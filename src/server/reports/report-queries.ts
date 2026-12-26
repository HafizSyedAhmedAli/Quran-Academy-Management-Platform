import { prisma } from '@/server/db/prisma';
import type { Actor } from '@/server/domain/access-policy';
import { canViewStudent } from '@/server/domain/access-policy';
import { NotFoundError } from '@/server/domain/errors';
import type { ReportFacts } from '@/server/domain/report-facts';
import { monthLabel } from '@/server/domain/report-period';
import { finalizeBlockers } from '@/server/domain/report-rules';
import { reportSnapshotSchema, type ReportSnapshot } from '@/server/domain/report-snapshot';
import { getReportStorage, type ReportStorage } from '@/server/integrations/storage/report-storage';
import { todayOf, type Clock } from '@/server/schedules/shared';
import { parseId, requireTeacher } from '@/server/students/shared';
import { getStudentForActor } from '@/server/students/student-queries';
import { loadReportFacts } from './report-facts-loader';
import { toReportView, type ReportView } from './report-commands';

export type ReportListItem = {
  id: string;
  year: number;
  month: number;
  label: string;
  version: number;
  status: 'DRAFT' | 'FINALIZED';
  finalizedAt: Date | null;
};

export type ReportDetail =
  | {
      kind: 'draft';
      report: ReportView;
      student: { id: string; fullName: string };
      facts: ReportFacts;
      blockers: string[];
    }
  | {
      kind: 'finalized';
      report: ReportView;
      student: { id: string; fullName: string };
      snapshot: ReportSnapshot;
    };

// Teachers see every version. Parents see only the latest finalized version of each month.
export async function listReportsForStudent(
  actor: Actor,
  studentId: string,
): Promise<ReportListItem[]> {
  const student = await getStudentForActor(actor, studentId);
  const rows = await prisma.monthlyReport.findMany({
    where: {
      studentId: student.id,
      ...(actor.role === 'PARENT' ? { status: 'FINALIZED' as const } : {}),
    },
    orderBy: [{ year: 'desc' }, { month: 'desc' }, { version: 'desc' }],
  });

  const latest = new Map<string, number>();
  for (const r of rows) {
    if (r.status !== 'FINALIZED') continue;
    const key = `${r.year}-${r.month}`;
    latest.set(key, Math.max(latest.get(key) ?? 0, r.version));
  }

  return rows
    .filter((r) => actor.role === 'TEACHER' || latest.get(`${r.year}-${r.month}`) === r.version)
    .map((r) => ({
      id: r.id,
      year: r.year,
      month: r.month,
      label: monthLabel(r.year, r.month),
      version: r.version,
      status: r.status,
      finalizedAt: r.finalizedAt,
    }));
}

export async function getReportDetail(
  actor: Actor,
  reportId: string,
  clock: Clock = {},
): Promise<ReportDetail> {
  requireTeacher(actor);
  const row = await prisma.monthlyReport.findUnique({
    where: { id: parseId(reportId) },
    include: { student: { select: { id: true, fullName: true } } },
  });
  if (!row) throw new NotFoundError();
  const report = toReportView(row);

  if (row.status === 'FINALIZED') {
    return {
      kind: 'finalized',
      report,
      student: row.student,
      snapshot: reportSnapshotSchema.parse(row.snapshot),
    };
  }

  const today = todayOf(clock);
  const facts = await loadReportFacts(prisma, row.studentId, row.year, row.month, today);
  return {
    kind: 'draft',
    report,
    student: row.student,
    facts,
    blockers: finalizeBlockers({
      reviewedSections: row.reviewedSections,
      overallRating: row.overallRating,
      year: row.year,
      month: row.month,
      today,
      unrecordedSessions: facts.unrecordedSessions,
    }),
  };
}

const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'student';

/**
 * Teachers may download any finalized version. A parent may download only the latest finalized
 * report of a month for their own child. Everything else is indistinguishable from "not found".
 */
export async function getReportPdf(
  actor: Actor,
  reportId: string,
  storage: ReportStorage = getReportStorage(),
): Promise<{ bytes: Uint8Array; filename: string }> {
  const report = await prisma.monthlyReport.findUnique({
    where: { id: parseId(reportId) },
    include: {
      student: { select: { fullName: true, parents: { select: { parentId: true } } } },
    },
  });
  if (!report || report.status !== 'FINALIZED' || !report.pdfStorageKey) throw new NotFoundError();

  if (actor.role === 'PARENT') {
    if (
      !canViewStudent(
        actor,
        report.student.parents.map((p) => p.parentId),
      )
    )
      throw new NotFoundError();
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
    if (latest?.id !== report.id) throw new NotFoundError();
  }

  const bytes = await storage.get(report.pdfStorageKey);
  if (!bytes) throw new Error('The stored report file is missing');

  const month = String(report.month).padStart(2, '0');
  return {
    bytes,
    filename: `report-${slug(report.student.fullName)}-${report.year}-${month}-v${report.version}.pdf`,
  };
}
