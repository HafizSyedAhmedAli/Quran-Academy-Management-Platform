import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '@/server/db/prisma';
import { resetDb, createParent, createStudent, createSchedule, createSession } from './helpers';

const NOW = new Date('2026-12-05T08:00:00Z');

async function finalizedReport(studentId: string, version = 1) {
  return prisma.monthlyReport.create({
    data: {
      studentId,
      year: 2026,
      month: 11,
      version,
      status: 'FINALIZED',
      overallRating: 'A',
      snapshot: { placeholder: true },
      pdfStorageKey: `reports/x/${version}.pdf`,
      finalizedAt: NOW,
    },
  });
}

describe('integration constraints (PostgreSQL)', () => {
  beforeEach(resetDb);

  it('requires a consent timestamp exactly when a consent decision exists', async () => {
    const { parent } = await createParent('a@example.com');
    await expect(
      prisma.parent.update({ where: { id: parent.id }, data: { whatsappConsent: 'OPTED_IN' } }),
    ).rejects.toThrow();
    await prisma.parent.update({
      where: { id: parent.id },
      data: { whatsappConsent: 'OPTED_IN', whatsappConsentAt: NOW },
    });
    await expect(
      prisma.parent.update({ where: { id: parent.id }, data: { whatsappConsentAt: null } }),
    ).rejects.toThrow();
  });

  it('keeps meeting link fields consistent', async () => {
    const s = await createStudent('Ali');
    const sch = await createSchedule(s.id);
    const session = await createSession(sch.id, s.id);
    const update = (data: Record<string, unknown>) =>
      prisma.classSession.update({ where: { id: session.id }, data });

    await expect(update({ meetUrl: 'https://meet.google.com/abc' })).rejects.toThrow(); // no provider
    await expect(
      update({ meetUrl: 'https://meet.google.com/abc', meetProvider: 'MANUAL' }),
    ).rejects.toThrow(); // no timestamp
    await expect(
      update({
        meetUrl: 'https://meet.google.com/' + 'a'.repeat(300),
        meetProvider: 'MANUAL',
        meetCreatedAt: NOW,
      }),
    ).rejects.toThrow();
    await update({
      meetUrl: 'https://meet.google.com/abc',
      meetProvider: 'MANUAL',
      meetCreatedAt: NOW,
    });
  });

  it('allows one active delivery per report, parent and channel, but retries after a failure', async () => {
    const a = await createParent('a@example.com');
    const b = await createParent('b@example.com');
    const s = await createStudent('Ali', [a.parent.id, b.parent.id]);
    const report = await finalizedReport(s.id);
    const delivery = (parentId: string, o: Record<string, unknown> = {}) =>
      prisma.reportDelivery.create({
        data: {
          reportId: report.id,
          parentId,
          channel: 'WHATSAPP_API',
          recipient: '+923001234567',
          ...o,
        },
      });

    const first = await delivery(a.parent.id);
    await expect(delivery(a.parent.id)).rejects.toMatchObject({ code: 'P2002' });

    await prisma.reportDelivery.update({
      where: { id: first.id },
      data: { status: 'FAILED', failedAt: NOW },
    });
    await delivery(a.parent.id); // retry after failure
    await delivery(a.parent.id, { channel: 'WHATSAPP_MANUAL', status: 'SENT', sentAt: NOW }); // other channel
    await delivery(b.parent.id); // other parent
    expect(await prisma.reportDelivery.count()).toBe(4);
  });

  it('requires timestamps and a message id for the states that imply them', async () => {
    const a = await createParent('a@example.com');
    const s = await createStudent('Ali', [a.parent.id]);
    const report = await finalizedReport(s.id);
    const base = {
      reportId: report.id,
      parentId: a.parent.id,
      channel: 'WHATSAPP_API' as const,
      recipient: '+92',
    };

    await expect(
      prisma.reportDelivery.create({ data: { ...base, status: 'SENT', providerMessageId: 'w1' } }),
    ).rejects.toThrow(); // no sentAt
    await expect(
      prisma.reportDelivery.create({ data: { ...base, status: 'SENT', sentAt: NOW } }),
    ).rejects.toThrow(); // no message id
    await expect(
      prisma.reportDelivery.create({ data: { ...base, status: 'FAILED' } }),
    ).rejects.toThrow(); // no failedAt
    await prisma.reportDelivery.create({
      data: { ...base, status: 'SENT', sentAt: NOW, providerMessageId: 'w1' },
    });
  });

  it('keeps provider message ids and webhook events unique', async () => {
    const a = await createParent('a@example.com');
    const b = await createParent('b@example.com');
    const s = await createStudent('Ali', [a.parent.id, b.parent.id]);
    const report = await finalizedReport(s.id);
    const sent = (parentId: string) =>
      prisma.reportDelivery.create({
        data: {
          reportId: report.id,
          parentId,
          channel: 'WHATSAPP_API',
          recipient: '+92',
          status: 'SENT',
          sentAt: NOW,
          providerMessageId: 'wamid.SAME',
        },
      });
    await sent(a.parent.id);
    await expect(sent(b.parent.id)).rejects.toMatchObject({ code: 'P2002' });

    await prisma.webhookEvent.create({ data: { provider: 'whatsapp', eventKey: 'k1' } });
    await expect(
      prisma.webhookEvent.create({ data: { provider: 'whatsapp', eventKey: 'k1' } }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('protects delivery history: a report or parent with deliveries cannot be deleted', async () => {
    const a = await createParent('a@example.com');
    const s = await createStudent('Ali', [a.parent.id]);
    const report = await finalizedReport(s.id);
    await prisma.reportDelivery.create({
      data: {
        reportId: report.id,
        parentId: a.parent.id,
        channel: 'WHATSAPP_MANUAL',
        recipient: '+92',
        status: 'SENT',
        sentAt: NOW,
      },
    });
    await expect(prisma.parent.delete({ where: { id: a.parent.id } })).rejects.toThrow();
  });
});
