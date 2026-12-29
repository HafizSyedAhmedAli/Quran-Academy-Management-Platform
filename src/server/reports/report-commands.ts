import { prisma } from '@/server/db/prisma';
import { getAcademyConfig } from '@/server/config/academy';
import type { Actor } from '@/server/domain/access-policy';
import { ConflictError, NotFoundError, ValidationError } from '@/server/domain/errors';
import { buildReportSnapshot } from '@/server/domain/report-snapshot';
import { renderReportHtml } from '@/server/domain/report-html';
import { firstDayOfMonth, monthLabel } from '@/server/domain/report-period';
import {
  assertCanFinalize,
  REPORT_SECTIONS,
  type OverallRating,
  type ReportSection,
} from '@/server/domain/report-rules';
import { createReportDraftSchema, reportReviewSchema } from '@/server/domain/report-schemas';
import { reportStorageKey } from '@/server/integrations/storage/report-storage';
import { todayOf, type Clock } from '@/server/schedules/shared';
import { isUniqueViolation, parseId, requireTeacher } from '@/server/students/shared';
import { defaultReportDeps, type ReportDeps } from './report-deps';
import { loadReportFacts } from './report-facts-loader';

export type ReportView = {
  id: string;
  studentId: string;
  year: number;
  month: number;
  label: string;
  version: number;
  status: 'DRAFT' | 'FINALIZED';
  review: {
    quranReading: string | null;
    tajweed: string | null;
    duasSurahs: string | null;
    behaviorFocus: string | null;
    teacherComments: string | null;
    overallRating: OverallRating | null;
  };
  reviewedSections: ReportSection[];
  finalizedAt: Date | null;
  hasPdf: boolean;
};

type ReportRow = {
  id: string;
  studentId: string;
  year: number;
  month: number;
  version: number;
  status: 'DRAFT' | 'FINALIZED';
  quranReading: string | null;
  tajweed: string | null;
  duasSurahs: string | null;
  behaviorFocus: string | null;
  teacherComments: string | null;
  overallRating: OverallRating | null;
  reviewedSections: string[];
  finalizedAt: Date | null;
  pdfStorageKey: string | null;
};

const isSection = (s: string): s is ReportSection =>
  (REPORT_SECTIONS as readonly string[]).includes(s);

export const toReportView = (r: ReportRow): ReportView => ({
  id: r.id,
  studentId: r.studentId,
  year: r.year,
  month: r.month,
  label: monthLabel(r.year, r.month),
  version: r.version,
  status: r.status,
  review: {
    quranReading: r.quranReading,
    tajweed: r.tajweed,
    duasSurahs: r.duasSurahs,
    behaviorFocus: r.behaviorFocus,
    teacherComments: r.teacherComments,
    overallRating: r.overallRating,
  },
  reviewedSections: r.reviewedSections.filter(isSection),
  finalizedAt: r.finalizedAt,
  hasPdf: r.pdfStorageKey !== null,
});

const audit = (
  actor: Actor,
  action: string,
  entityId: string,
  metadata: Record<string, string>,
) => ({
  actorId: actor.userId,
  action,
  entity: 'MonthlyReport',
  entityId,
  metadata,
});

const linesToText = (lines: string[]): string | null =>
  lines.length > 0 ? lines.join('\n') : null;

const NOT_EDITABLE = 'A finalized report cannot be edited. Create a new version instead.';

export async function createReportDraft(
  actor: Actor,
  input: unknown,
  clock: Clock = {},
): Promise<ReportView> {
  requireTeacher(actor);
  const data = createReportDraftSchema.parse(input);
  const today = todayOf(clock);
  if (firstDayOfMonth(data.year, data.month) > today) {
    throw new ValidationError('That month has not started yet');
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const student = await tx.student.findUnique({
        where: { id: data.studentId },
        select: { id: true },
      });
      if (!student) throw new NotFoundError();

      const existing = await tx.monthlyReport.findMany({
        where: { studentId: data.studentId, year: data.year, month: data.month },
        orderBy: { version: 'desc' },
      });
      const openDraft = existing.find((r) => r.status === 'DRAFT');
      if (openDraft) return toReportView(openDraft);

      const latest = existing[0];
      const facts = await loadReportFacts(tx, data.studentId, data.year, data.month, today);
      // A correction keeps the teacher's own text. A first draft only pre-fills the progress
      // sections from recorded entries; behavior, comments and rating are never invented.
      const review = latest
        ? {
            quranReading: latest.quranReading,
            tajweed: latest.tajweed,
            duasSurahs: latest.duasSurahs,
            behaviorFocus: latest.behaviorFocus,
            teacherComments: latest.teacherComments,
            overallRating: latest.overallRating,
          }
        : {
            quranReading: linesToText(facts.progressLines.QURAN_READING),
            tajweed: linesToText(facts.progressLines.TAJWEED),
            duasSurahs: linesToText(facts.progressLines.DUA_SURAH),
            behaviorFocus: null,
            teacherComments: null,
            overallRating: null,
          };

      const version = (latest?.version ?? 0) + 1;
      const created = await tx.monthlyReport.create({
        data: {
          studentId: data.studentId,
          year: data.year,
          month: data.month,
          version,
          ...review,
          reviewedSections: [],
        },
      });
      await tx.auditEvent.create({
        data: audit(actor, 'report.draft_created', created.id, {
          version: String(version),
          month: `${data.year}-${String(data.month).padStart(2, '0')}`,
        }),
      });
      return toReportView(created);
    });
  } catch (e) {
    if (isUniqueViolation(e)) {
      const draft = await prisma.monthlyReport.findFirst({
        where: { studentId: data.studentId, year: data.year, month: data.month, status: 'DRAFT' },
      });
      if (draft) return toReportView(draft);
    }
    throw e;
  }
}

export async function saveReportReview(
  actor: Actor,
  reportId: string,
  input: unknown,
): Promise<ReportView> {
  requireTeacher(actor);
  const id = parseId(reportId);
  const data = reportReviewSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const report = await tx.monthlyReport.findUnique({ where: { id } });
    if (!report) throw new NotFoundError();
    if (report.status !== 'DRAFT') throw new ValidationError(NOT_EDITABLE);

    const { count } = await tx.monthlyReport.updateMany({ where: { id, status: 'DRAFT' }, data });
    if (count === 0) throw new ConflictError('This report was finalized by someone else');
    return toReportView(await tx.monthlyReport.findUniqueOrThrow({ where: { id } }));
  });
}

// Replaces the three progress texts with the current factual lines and asks for fresh confirmation.
export async function reloadProgressText(
  actor: Actor,
  reportId: string,
  clock: Clock = {},
): Promise<ReportView> {
  requireTeacher(actor);
  const id = parseId(reportId);
  const today = todayOf(clock);

  return prisma.$transaction(async (tx) => {
    const report = await tx.monthlyReport.findUnique({ where: { id } });
    if (!report) throw new NotFoundError();
    if (report.status !== 'DRAFT') throw new ValidationError(NOT_EDITABLE);

    const facts = await loadReportFacts(tx, report.studentId, report.year, report.month, today);
    const { count } = await tx.monthlyReport.updateMany({
      where: { id, status: 'DRAFT' },
      data: {
        quranReading: linesToText(facts.progressLines.QURAN_READING),
        tajweed: linesToText(facts.progressLines.TAJWEED),
        duasSurahs: linesToText(facts.progressLines.DUA_SURAH),
        reviewedSections: report.reviewedSections.filter(
          (s) => s !== 'QURAN_READING' && s !== 'TAJWEED' && s !== 'DUAS_SURAHS',
        ),
      },
    });
    if (count === 0) throw new ConflictError('This report was finalized by someone else');
    return toReportView(await tx.monthlyReport.findUniqueOrThrow({ where: { id } }));
  });
}

/**
 * Freezes the report: snapshot + PDF + private storage. The PDF is rendered and stored before the
 * database row flips to FINALIZED, so a failure leaves a normal draft and a retry just works.
 */
export async function finalizeReport(
  actor: Actor,
  reportId: string,
  clock: Clock = {},
  deps: ReportDeps = defaultReportDeps(),
): Promise<ReportView> {
  requireTeacher(actor);
  const id = parseId(reportId);
  const now = clock.now ?? new Date();
  const today = todayOf(clock);

  const report = await prisma.monthlyReport.findUnique({
    where: { id },
    include: { student: { select: { id: true, fullName: true, classLevel: true } } },
  });
  if (!report) throw new NotFoundError();
  if (report.status !== 'DRAFT') throw new ValidationError('This report is already finalized');

  const facts = await loadReportFacts(prisma, report.studentId, report.year, report.month, today);
  assertCanFinalize({
    reviewedSections: report.reviewedSections,
    overallRating: report.overallRating,
    year: report.year,
    month: report.month,
    today,
    unrecordedSessions: facts.unrecordedSessions,
  });
  const rating = report.overallRating;
  if (rating === null) throw new ValidationError('Choose an overall rating');

  const config = getAcademyConfig();
  const snapshot = buildReportSnapshot({
    student: report.student,
    academyName: config.academyName,
    teacherName: config.teacherName,
    year: report.year,
    month: report.month,
    version: report.version,
    facts,
    review: {
      quranReading: report.quranReading,
      tajweed: report.tajweed,
      duasSurahs: report.duasSurahs,
      behaviorFocus: report.behaviorFocus,
      teacherComments: report.teacherComments,
      overallRating: rating,
    },
    finalizedAt: now,
  });

  const pdf = await deps.renderPdf(renderReportHtml(snapshot));
  const key = reportStorageKey(report.studentId, report.id);
  await deps.storage.put(key, pdf);

  return prisma.$transaction(async (tx) => {
    // updatedAt guards against the teacher editing the draft in another tab meanwhile.
    const { count } = await tx.monthlyReport.updateMany({
      where: { id, status: 'DRAFT', updatedAt: report.updatedAt },
      data: { status: 'FINALIZED', snapshot, pdfStorageKey: key, finalizedAt: now },
    });
    if (count === 0)
      throw new ConflictError('The report changed while it was being finalized. Try again.');
    await tx.auditEvent.create({
      data: audit(actor, 'report.finalized', id, {
        version: String(report.version),
        month: `${report.year}-${String(report.month).padStart(2, '0')}`,
      }),
    });
    return toReportView(await tx.monthlyReport.findUniqueOrThrow({ where: { id } }));
  });
}
