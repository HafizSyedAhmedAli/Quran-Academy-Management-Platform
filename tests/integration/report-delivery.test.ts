import { prisma } from '@/server/db/prisma';
import { getReportSharing } from '@/server/deliveries/delivery-queries';
import {
  markReportSharedManually,
  sendReportViaWhatsapp,
  type WhatsappSendDeps,
} from '@/server/deliveries/report-delivery-commands';
import { ConflictError, ForbiddenError, ValidationError } from '@/server/domain/errors';
import { IntegrationError } from '@/server/integrations/errors';
import { reportStorageKey, type ReportStorage } from '@/server/integrations/storage/report-storage';
import { handleWhatsappWebhook } from '@/server/integrations/whatsapp/webhook';
import { createHmac, randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createParent,
  createStudent,
  createTeacher,
  fakeReportDeps,
  parentActor,
  resetDb,
  teacherActor,
} from './helpers';
import { WhatsappProvider } from '@/server/integrations/whatsapp/whatsapp-cloud';

const NOW = new Date('2026-12-05T08:00:00Z');
const NOW_SECONDS = Math.floor(NOW.getTime() / 1000);
const clock = { now: NOW };
const SECRET = 'test-app-secret';
const countAudit = (action: string) => prisma.auditEvent.count({ where: { action } });

async function finalizedReport(studentId: string, storage: ReportStorage, version = 1) {
  const id = randomUUID();
  const key = reportStorageKey(studentId, id);
  await prisma.monthlyReport.create({
    data: {
      id,
      studentId,
      year: 2026,
      month: 11,
      version,
      status: 'FINALIZED',
      overallRating: 'A',
      snapshot: { placeholder: true },
      pdfStorageKey: key,
      finalizedAt: NOW,
    },
  });
  await storage.put(key, Buffer.from('%PDF-test'));
  return id;
}

async function setup(
  opts: { consent?: 'UNKNOWN' | 'OPTED_IN' | 'OPTED_OUT'; number?: string | null } = {},
) {
  const t = await createTeacher();
  const a = await createParent('a@example.com');
  const consent = opts.consent ?? 'OPTED_IN';
  await prisma.parent.update({
    where: { id: a.parent.id },
    data: {
      whatsappNumber: opts.number === undefined ? '+923001234567' : opts.number,
      whatsappConsent: consent,
      whatsappConsentAt: consent === 'UNKNOWN' ? null : NOW,
    },
  });
  const s = await createStudent('Ali Khan', [a.parent.id]);
  const { storage } = await fakeReportDeps();
  const reportId = await finalizedReport(s.id, storage);
  const uploadPdf = vi.fn<WhatsappProvider['uploadPdf']>(async () => 'media-1');
  const sendReportTemplate = vi.fn<WhatsappProvider['sendReportTemplate']>(async () => ({
    messageId: 'wamid.TEST1',
  }));
  const deps: WhatsappSendDeps = {
    config: { templateName: 'monthly_report', templateLanguage: 'en' },
    provider: { uploadPdf, sendReportTemplate },
    storage,
  };
  return {
    t,
    a,
    s,
    reportId,
    uploadPdf,
    sendReportTemplate,
    deps,
    storage,
    actor: teacherActor(t),
  };
}

const send = (ctx: Awaited<ReturnType<typeof setup>>, parentId = ctx.a.parent.id) =>
  sendReportViaWhatsapp(ctx.actor, ctx.reportId, { parentId }, clock, ctx.deps);

describe('sendReportViaWhatsapp', () => {
  beforeEach(resetDb);

  it('uploads the stored PDF, sends the template and records the provider message id', async () => {
    const ctx = await setup();
    const view = await send(ctx);
    expect(view).toMatchObject({
      status: 'SENT',
      channel: 'WHATSAPP_API',
      recipient: '+923001234567',
    });

    expect(ctx.uploadPdf).toHaveBeenCalledTimes(1);
    const [bytes, filename] = ctx.uploadPdf.mock.calls[0]!;
    expect(Buffer.from(bytes).toString()).toBe('%PDF-test');
    expect(filename).toBe('report-ali-khan-2026-11-v1.pdf');
    expect(ctx.sendReportTemplate).toHaveBeenCalledWith({
      to: '923001234567',
      templateName: 'monthly_report',
      language: 'en',
      mediaId: 'media-1',
      filename: 'report-ali-khan-2026-11-v1.pdf',
      bodyParams: ['Ali Khan', 'November 2026'],
    });

    const row = await prisma.reportDelivery.findFirstOrThrow();
    expect(row).toMatchObject({ providerMessageId: 'wamid.TEST1', status: 'SENT' });
    expect(row.sentAt).toEqual(NOW);
    expect(await countAudit('report.whatsapp_sent')).toBe(1);
  });

  it.each([
    ['no opt-in recorded', { consent: 'UNKNOWN' as const }, /opt-in/],
    ['the parent opted out', { consent: 'OPTED_OUT' as const }, /opt-in/],
    ['no WhatsApp number', { number: null }, /number/],
  ])('refuses when %s', async (_name, opts, message) => {
    const ctx = await setup(opts);
    await expect(send(ctx)).rejects.toBeInstanceOf(ValidationError);
    await expect(send(ctx)).rejects.toThrow(message);
    expect(ctx.uploadPdf).not.toHaveBeenCalled();
    expect(await prisma.reportDelivery.count()).toBe(0);
  });

  it('refuses drafts, superseded versions and parents who are not linked to the student', async () => {
    const ctx = await setup();
    const draft = await prisma.monthlyReport.create({
      data: { studentId: ctx.s.id, year: 2026, month: 10, version: 1 },
    });
    await expect(
      sendReportViaWhatsapp(ctx.actor, draft.id, { parentId: ctx.a.parent.id }, clock, ctx.deps),
    ).rejects.toThrow(/finalized/);

    await finalizedReport(ctx.s.id, ctx.storage, 2); // v2 supersedes v1 for the same month
    await expect(send(ctx)).rejects.toThrow(/newer version/);

    const stranger = await createParent('b@example.com');
    const v2 = await prisma.monthlyReport.findFirstOrThrow({ where: { version: 2 } });
    await expect(
      sendReportViaWhatsapp(ctx.actor, v2.id, { parentId: stranger.parent.id }, clock, ctx.deps),
    ).rejects.toThrow(/not linked/);
    expect(ctx.sendReportTemplate).not.toHaveBeenCalled();
  });

  it('never sends twice, even when two requests arrive at the same moment', async () => {
    const ctx = await setup();
    const results = await Promise.allSettled([send(ctx), send(ctx)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(rejected.reason).toBeInstanceOf(ConflictError);
    expect(ctx.sendReportTemplate).toHaveBeenCalledTimes(1);
    await expect(send(ctx)).rejects.toBeInstanceOf(ConflictError);
  });

  it('records a failed attempt and lets the teacher retry', async () => {
    const ctx = await setup();
    ctx.sendReportTemplate.mockRejectedValueOnce(
      new IntegrationError('REJECTED', 'Template name does not exist', '132001'),
    );
    await expect(send(ctx)).rejects.toMatchObject({ kind: 'REJECTED' });

    const failed = await prisma.reportDelivery.findFirstOrThrow();
    expect(failed).toMatchObject({ status: 'FAILED', errorCode: '132001' });
    expect(failed.errorMessage).toContain('Template name does not exist');
    expect(failed.failedAt).toEqual(NOW);
    expect(await countAudit('report.whatsapp_failed')).toBe(1);

    expect(await send(ctx)).toMatchObject({ status: 'SENT' });
    expect(await prisma.reportDelivery.count()).toBe(2);
  });

  it('warns that a network failure during the send may still have delivered the message', async () => {
    const ctx = await setup();
    ctx.sendReportTemplate.mockRejectedValueOnce(
      new IntegrationError('UNAVAILABLE', 'Could not reach WhatsApp.'),
    );
    await expect(send(ctx)).rejects.toMatchObject({ kind: 'UNAVAILABLE' });
    expect((await prisma.reportDelivery.findFirstOrThrow()).errorMessage).toContain(
      'may still have been delivered',
    );
  });

  it('fails cleanly when the stored PDF is missing', async () => {
    const ctx = await setup();
    const emptyStorage = (await fakeReportDeps()).storage;
    await expect(
      sendReportViaWhatsapp(ctx.actor, ctx.reportId, { parentId: ctx.a.parent.id }, clock, {
        ...ctx.deps,
        storage: emptyStorage,
      }),
    ).rejects.toThrow(/missing/);
    expect(await prisma.reportDelivery.findFirstOrThrow()).toMatchObject({ status: 'FAILED' });
    expect(ctx.uploadPdf).not.toHaveBeenCalled();
  });

  it('explains that WhatsApp is not configured and writes nothing', async () => {
    const ctx = await setup();
    await expect(
      sendReportViaWhatsapp(ctx.actor, ctx.reportId, { parentId: ctx.a.parent.id }, clock, {
        ...ctx.deps,
        config: null,
        provider: null,
      }),
    ).rejects.toMatchObject({ kind: 'NOT_CONFIGURED' });
    expect(await prisma.reportDelivery.count()).toBe(0);
  });

  it('forbids parents', async () => {
    const ctx = await setup();
    await expect(
      sendReportViaWhatsapp(
        parentActor(ctx.a.user, ctx.a.parent),
        ctx.reportId,
        { parentId: ctx.a.parent.id },
        clock,
        ctx.deps,
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(await prisma.reportDelivery.count()).toBe(0);
  });
});

describe('markReportSharedManually', () => {
  beforeEach(resetDb);

  it('records a manual share without needing the API or an opt-in, once per parent', async () => {
    const ctx = await setup({ consent: 'UNKNOWN' });
    const view = await markReportSharedManually(
      ctx.actor,
      ctx.reportId,
      { parentId: ctx.a.parent.id, note: ' sent by hand ' },
      clock,
    );
    expect(view).toMatchObject({
      channel: 'WHATSAPP_MANUAL',
      status: 'SENT',
      note: 'sent by hand',
    });
    expect(await countAudit('report.whatsapp_manual')).toBe(1);
    await expect(
      markReportSharedManually(ctx.actor, ctx.reportId, { parentId: ctx.a.parent.id }, clock),
    ).rejects.toBeInstanceOf(ConflictError);
    await expect(
      markReportSharedManually(
        parentActor(ctx.a.user, ctx.a.parent),
        ctx.reportId,
        { parentId: ctx.a.parent.id },
        clock,
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe('getReportSharing', () => {
  beforeEach(resetDb);

  it('lists linked parents with what blocks sending and a manual chat link', async () => {
    const ctx = await setup({ consent: 'UNKNOWN' });
    const sharing = await getReportSharing(ctx.actor, ctx.reportId, {
      configured: true,
      academyName: 'Quran Academy',
    });
    expect(sharing.isLatest).toBe(true);
    expect(sharing.targets).toHaveLength(1);
    expect(sharing.targets[0]).toMatchObject({
      name: 'a@example.com',
      apiBlocker: 'No WhatsApp opt-in recorded',
      api: null,
    });
    expect(sharing.targets[0]?.manualLink).toMatch(/^https:\/\/wa\.me\/923001234567\?text=/);
    expect(decodeURIComponent(sharing.targets[0]?.manualLink ?? '')).toContain('Ali Khan');

    await prisma.parent.update({
      where: { id: ctx.a.parent.id },
      data: { whatsappConsent: 'OPTED_IN', whatsappConsentAt: NOW },
    });
    expect(
      (await getReportSharing(ctx.actor, ctx.reportId, { configured: true })).targets[0]
        ?.apiBlocker,
    ).toBeNull();
    expect(
      (await getReportSharing(ctx.actor, ctx.reportId, { configured: false })).targets[0]
        ?.apiBlocker,
    ).toMatch(/not configured/);
  });
});

describe('WhatsApp webhook', () => {
  beforeEach(resetDb);

  const sign = (body: string) =>
    'sha256=' + createHmac('sha256', SECRET).update(body).digest('hex');
  const payload = (...statuses: object[]) =>
    JSON.stringify({
      object: 'whatsapp_business_account',
      entry: [
        {
          id: '1',
          changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', statuses } }],
        },
      ],
    });
  const status = (id: string, s: string, offset: number, extra: object = {}) => ({
    id,
    status: s,
    timestamp: String(NOW_SECONDS + offset),
    recipient_id: '923001234567',
    ...extra,
  });
  const ingest = (body: string, signature: string | null = sign(body)) =>
    handleWhatsappWebhook({ rawBody: body, signature, appSecret: SECRET });
  const at = (offset: number) => new Date((NOW_SECONDS + offset) * 1000);

  async function sentDelivery() {
    const ctx = await setup();
    await prisma.reportDelivery.create({
      data: {
        reportId: ctx.reportId,
        parentId: ctx.a.parent.id,
        channel: 'WHATSAPP_API',
        recipient: '+923001234567',
        status: 'SENT',
        sentAt: NOW,
        providerMessageId: 'wamid.TEST1',
      },
    });
    return ctx;
  }
  const delivery = () => prisma.reportDelivery.findFirstOrThrow();

  it('advances the delivery through delivered and read with the provider’s timestamps', async () => {
    await sentDelivery();
    expect(
      await ingest(
        payload(status('wamid.TEST1', 'delivered', 5), status('wamid.TEST1', 'read', 60)),
      ),
    ).toMatchObject({ status: 200 });
    const row = await delivery();
    expect(row.status).toBe('READ');
    expect(row.deliveredAt).toEqual(at(5));
    expect(row.readAt).toEqual(at(60));
  });

  it('rejects a bad signature or malformed body without touching anything', async () => {
    await sentDelivery();
    const body = payload(status('wamid.TEST1', 'delivered', 5));
    expect(await ingest(body, 'sha256=' + '0'.repeat(64))).toMatchObject({ status: 401 });
    expect(await ingest(body, null)).toMatchObject({ status: 401 });
    expect(await ingest('{not json', sign('{not json'))).toMatchObject({ status: 400 });
    expect((await delivery()).status).toBe('SENT');
    expect(await prisma.webhookEvent.count()).toBe(0);
  });

  it('processes a repeated event only once', async () => {
    await sentDelivery();
    const body = payload(status('wamid.TEST1', 'delivered', 5));
    await ingest(body);
    await ingest(body);
    expect(await prisma.webhookEvent.count()).toBe(1);
    expect((await delivery()).deliveredAt).toEqual(at(5));
  });

  it('handles events arriving out of order: read implies delivered, and a late delivered is ignored', async () => {
    await sentDelivery();
    await ingest(payload(status('wamid.TEST1', 'read', 60)));
    let row = await delivery();
    expect(row).toMatchObject({ status: 'READ' });
    expect(row.deliveredAt).toEqual(at(60));
    await ingest(payload(status('wamid.TEST1', 'delivered', 5)));
    row = await delivery();
    expect(row.status).toBe('READ');
    expect(row.deliveredAt).toEqual(at(60));
  });

  it('records a failure with its error, but ignores a failure after delivery', async () => {
    await sentDelivery();
    await ingest(
      payload(
        status('wamid.TEST1', 'failed', 5, {
          errors: [{ code: 131026, title: 'Message undeliverable' }],
        }),
      ),
    );
    expect(await delivery()).toMatchObject({
      status: 'FAILED',
      errorCode: '131026',
      errorMessage: 'Message undeliverable',
    });

    await prisma.reportDelivery.deleteMany();
    await prisma.reportDelivery.create({
      data: {
        reportId: (await prisma.monthlyReport.findFirstOrThrow()).id,
        parentId: (await prisma.parent.findFirstOrThrow()).id,
        channel: 'WHATSAPP_API',
        recipient: '+92',
        status: 'DELIVERED',
        sentAt: NOW,
        deliveredAt: NOW,
        providerMessageId: 'wamid.TEST2',
      },
    });
    await ingest(payload(status('wamid.TEST2', 'failed', 9)));
    expect(await delivery()).toMatchObject({ status: 'DELIVERED' });
  });

  it('keeps an event for an unknown message and applies it once the send is recorded', async () => {
    const ctx = await setup();
    await ingest(payload(status('wamid.TEST1', 'delivered', 5)));
    const stored = await prisma.webhookEvent.findFirstOrThrow();
    expect(stored.appliedAt).toBeNull();
    expect(await prisma.reportDelivery.count()).toBe(0);

    await send(ctx); // provider returns wamid.TEST1
    const row = await delivery();
    expect(row.status).toBe('DELIVERED');
    expect(row.deliveredAt).toEqual(at(5));
    expect((await prisma.webhookEvent.findFirstOrThrow()).appliedAt).not.toBeNull();
  });
});
