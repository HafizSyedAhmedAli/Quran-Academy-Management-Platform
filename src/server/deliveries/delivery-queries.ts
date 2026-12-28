import { prisma } from '@/server/db/prisma';
import { getAcademyConfig } from '@/server/config/academy';
import { getWhatsappConfig } from '@/server/config/integrations';
import type { Actor } from '@/server/domain/access-policy';
import { NotFoundError, ValidationError } from '@/server/domain/errors';
import { monthLabel } from '@/server/domain/report-period';
import { buildManualWhatsappLink, sendBlocker, type Consent } from '@/server/domain/whatsapp-rules';
import { parseId, requireTeacher } from '@/server/students/shared';
import { toDeliveryView, type DeliveryView } from './delivery-view';

export type ShareTarget = {
  parentId: string;
  name: string;
  whatsappNumber: string | null;
  consent: Consent;
  apiBlocker: string | null; // null = can send via the WhatsApp API now
  api: DeliveryView | null;
  manual: DeliveryView | null;
  manualLink: string | null;
};

export type ReportSharing = {
  reportId: string;
  isLatest: boolean;
  whatsappConfigured: boolean;
  targets: ShareTarget[];
};

export async function getReportSharing(
  actor: Actor,
  reportId: string,
  overrides: { configured?: boolean; academyName?: string } = {},
): Promise<ReportSharing> {
  requireTeacher(actor);
  const report = await prisma.monthlyReport.findUnique({
    where: { id: parseId(reportId) },
    include: {
      student: { select: { fullName: true, parents: { select: { parent: true } } } },
      deliveries: { orderBy: { createdAt: 'desc' } },
    },
  });
  if (!report) throw new NotFoundError();
  if (report.status !== 'FINALIZED')
    throw new ValidationError('Only a finalized report can be shared');

  const latest = await prisma.monthlyReport.findFirst({
    where: {
      studentId: report.studentId,
      year: report.year,
      month: report.month,
      status: 'FINALIZED',
    },
    orderBy: { version: 'desc' },
    select: { id: true },
  });
  const isLatest = latest?.id === report.id;
  const configured = overrides.configured ?? getWhatsappConfig() !== null;
  const academy = overrides.academyName ?? getAcademyConfig().academyName;
  const text = `Assalamu alaikum. ${report.student.fullName}'s ${monthLabel(report.year, report.month)} progress report from ${academy} is ready. I'm sending the PDF now.`;

  const targets = report.student.parents
    .map(({ parent }) => {
      const mine = report.deliveries.filter((d) => d.parentId === parent.id);
      const api = mine.find((d) => d.channel === 'WHATSAPP_API') ?? null; // newest first
      const manual = mine.find((d) => d.channel === 'WHATSAPP_MANUAL') ?? null;
      const active =
        mine.find((d) => d.channel === 'WHATSAPP_API' && d.status !== 'FAILED') ?? null;
      return {
        parentId: parent.id,
        name: parent.fullName,
        whatsappNumber: parent.whatsappNumber,
        consent: parent.whatsappConsent,
        apiBlocker: sendBlocker({
          configured,
          isLatest,
          whatsappNumber: parent.whatsappNumber,
          consent: parent.whatsappConsent,
          existingStatus: active?.status ?? null,
        }),
        api: api ? toDeliveryView(api) : null,
        manual: manual ? toDeliveryView(manual) : null,
        manualLink: parent.whatsappNumber
          ? buildManualWhatsappLink(parent.whatsappNumber, text)
          : null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return { reportId: report.id, isLatest, whatsappConfigured: configured, targets };
}
