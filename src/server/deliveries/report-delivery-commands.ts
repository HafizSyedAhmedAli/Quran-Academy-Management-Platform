import { prisma } from '@/server/db/prisma';
import type { DbClient } from '@/server/db/client-type';
import { getWhatsappConfig } from '@/server/config/integrations';
import type { Actor } from '@/server/domain/access-policy';
import { ConflictError, NotFoundError, ValidationError } from '@/server/domain/errors';
import { manualShareSchema, sendReportSchema } from '@/server/domain/integration-schemas';
import { monthLabel, reportFileName } from '@/server/domain/report-period';
import { sendBlocker, toWhatsappRecipient } from '@/server/domain/whatsapp-rules';
import { IntegrationError } from '@/server/integrations/errors';
import { getReportStorage, type ReportStorage } from '@/server/integrations/storage/report-storage';
import {
  createCloudWhatsappProvider,
  type WhatsappProvider,
} from '@/server/integrations/whatsapp/whatsapp-cloud';
import type { Clock } from '@/server/schedules/shared';
import { isUniqueViolation, parseId, requireTeacher } from '@/server/students/shared';
import { applyPendingEvents } from './delivery-events';
import { toDeliveryView, type DeliveryView } from './delivery-view';

export type WhatsappSendDeps = {
  config: { templateName: string; templateLanguage: string } | null;
  provider: WhatsappProvider | null;
  storage: ReportStorage;
};

export function defaultWhatsappDeps(): WhatsappSendDeps {
  const cfg = getWhatsappConfig();
  return {
    config: cfg && { templateName: cfg.templateName, templateLanguage: cfg.templateLanguage },
    provider: cfg ? createCloudWhatsappProvider(cfg) : null,
    storage: getReportStorage(),
  };
}

const audit = (
  actor: Actor,
  action: string,
  entityId: string,
  metadata: Record<string, string>,
) => ({
  actorId: actor.userId,
  action,
  entity: 'ReportDelivery',
  entityId,
  metadata,
});

// Only the latest finalized version of a month can be shared.
async function loadShareableReport(db: DbClient, reportId: string) {
  const report = await db.monthlyReport.findUnique({
    where: { id: reportId },
    include: { student: { select: { id: true, fullName: true } } },
  });
  if (!report) throw new NotFoundError();
  const key = report.pdfStorageKey;
  if (report.status !== 'FINALIZED' || !key)
    throw new ValidationError('Only a finalized report can be shared');

  const latest = await db.monthlyReport.findFirst({
    where: {
      studentId: report.studentId,
      year: report.year,
      month: report.month,
      status: 'FINALIZED',
    },
    orderBy: { version: 'desc' },
    select: { id: true },
  });
  if (latest?.id !== report.id) {
    throw new ValidationError('A newer version of this report exists. Share the latest version.');
  }
  return { report, key };
}

async function loadLinkedParent(db: DbClient, studentId: string, parentId: string) {
  const parent = await db.parent.findFirst({
    where: { id: parentId, students: { some: { studentId } } },
  });
  if (!parent) throw new ValidationError('That parent is not linked to this student');
  return parent;
}

function describeFailure(e: unknown, stage: string): { code: string; message: string } {
  if (e instanceof IntegrationError) {
    const note =
      e.kind === 'UNAVAILABLE' && stage === 'send'
        ? ' The message may still have been delivered. Check WhatsApp before retrying.'
        : '';
    return { code: e.code ?? e.kind, message: `${e.message}${note}`.slice(0, 300) };
  }
  return {
    code: 'ERROR',
    message: (e instanceof Error ? e.message : 'Unknown error').slice(0, 300),
  };
}

export async function sendReportViaWhatsapp(
  actor: Actor,
  reportId: string,
  input: unknown,
  clock: Clock = {},
  deps?: WhatsappSendDeps,
): Promise<DeliveryView> {
  requireTeacher(actor);
  const id = parseId(reportId);
  const { parentId } = sendReportSchema.parse(input);
  const d = deps ?? defaultWhatsappDeps();
  if (!d.config || !d.provider) {
    throw new IntegrationError(
      'NOT_CONFIGURED',
      'WhatsApp is not configured on this server. Share the report manually.',
    );
  }
  const config = d.config;
  const provider = d.provider;
  const now = clock.now ?? new Date();

  const { report, key } = await loadShareableReport(prisma, id);
  const parent = await loadLinkedParent(prisma, report.studentId, parentId);

  const existing = await prisma.reportDelivery.findFirst({
    where: { reportId: id, parentId, channel: 'WHATSAPP_API', status: { not: 'FAILED' } },
    select: { status: true },
  });
  const blocker = sendBlocker({
    configured: true,
    isLatest: true,
    whatsappNumber: parent.whatsappNumber,
    consent: parent.whatsappConsent,
    existingStatus: existing?.status ?? null,
  });
  if (blocker === 'Already sent')
    throw new ConflictError('This report was already sent to this parent on WhatsApp');
  const number = parent.whatsappNumber;
  if (blocker || !number) throw new ValidationError(blocker ?? 'No WhatsApp number');

  // The row exists before anything is sent, so a concurrent request hits the unique index and stops.
  let delivery;
  try {
    delivery = await prisma.reportDelivery.create({
      data: {
        reportId: id,
        parentId,
        channel: 'WHATSAPP_API',
        recipient: number,
        status: 'PENDING',
      },
    });
  } catch (e) {
    if (isUniqueViolation(e))
      throw new ConflictError('This report was already sent to this parent on WhatsApp');
    throw e;
  }

  const filename = reportFileName(
    report.student.fullName,
    report.year,
    report.month,
    report.version,
  );
  let stage = 'prepare';
  let messageId: string;
  try {
    const bytes = await d.storage.get(key);
    if (!bytes) throw new Error('The stored report file is missing');
    stage = 'upload';
    const mediaId = await provider.uploadPdf(bytes, filename);
    stage = 'send';
    ({ messageId } = await provider.sendReportTemplate({
      to: toWhatsappRecipient(number),
      templateName: config.templateName,
      language: config.templateLanguage,
      mediaId,
      filename,
      bodyParams: [report.student.fullName, monthLabel(report.year, report.month)],
    }));
  } catch (e) {
    const failure = describeFailure(e, stage);
    await prisma.$transaction(async (tx) => {
      await tx.reportDelivery.update({
        where: { id: delivery.id },
        data: {
          status: 'FAILED',
          failedAt: now,
          errorCode: failure.code,
          errorMessage: failure.message,
        },
      });
      await tx.auditEvent.create({
        data: audit(actor, 'report.whatsapp_failed', delivery.id, { code: failure.code, stage }),
      });
    });
    throw e;
  }

  return prisma.$transaction(async (tx) => {
    await tx.reportDelivery.update({
      where: { id: delivery.id },
      data: { status: 'SENT', providerMessageId: messageId, sentAt: now },
    });
    await tx.auditEvent.create({
      data: audit(actor, 'report.whatsapp_sent', delivery.id, { reportId: id }),
    });
    await applyPendingEvents(tx, messageId, now);
    return toDeliveryView(
      await tx.reportDelivery.findUniqueOrThrow({ where: { id: delivery.id } }),
    );
  });
}

export async function markReportSharedManually(
  actor: Actor,
  reportId: string,
  input: unknown,
  clock: Clock = {},
): Promise<DeliveryView> {
  requireTeacher(actor);
  const id = parseId(reportId);
  const { parentId, note } = manualShareSchema.parse(input);
  const now = clock.now ?? new Date();

  const { report } = await loadShareableReport(prisma, id);
  const parent = await loadLinkedParent(prisma, report.studentId, parentId);

  try {
    return await prisma.$transaction(async (tx) => {
      const row = await tx.reportDelivery.create({
        data: {
          reportId: id,
          parentId,
          channel: 'WHATSAPP_MANUAL',
          recipient: parent.whatsappNumber ?? 'manual',
          status: 'SENT',
          sentAt: now,
          note,
        },
      });
      await tx.auditEvent.create({
        data: audit(actor, 'report.whatsapp_manual', row.id, { reportId: id }),
      });
      return toDeliveryView(row);
    });
  } catch (e) {
    if (isUniqueViolation(e))
      throw new ConflictError('This report is already marked as shared with this parent');
    throw e;
  }
}
