import { prisma } from '@/server/db/prisma';
import type { Actor } from '@/server/domain/access-policy';
import { fromDbDate, type LocalDate } from '@/server/domain/local-date';
import {
  describeEntry,
  describeSummary,
  summarizeProgress,
  type ProgressCategory,
  type ProgressStatus,
  type ProgressSummary,
} from '@/server/domain/progress-rules';
import { parseId, requireTeacher } from '@/server/students/shared';
import { getStudentForActor, type StudentView } from '@/server/students/student-queries';
import { toEntryView, type ProgressEntryView } from './progress-commands';

export type OverviewEntry = {
  id: string;
  sessionId: string;
  localDate: LocalDate;
  category: ProgressCategory;
  reference: string;
  status: ProgressStatus;
  note: string | null;
};

export type ProgressOverview = {
  student: StudentView;
  summary: ProgressSummary;
  lines: Record<ProgressCategory, string[]>;
  entries: OverviewEntry[]; // teachers only
};

export async function listSessionProgress(
  actor: Actor,
  sessionId: string,
): Promise<ProgressEntryView[]> {
  requireTeacher(actor);
  const rows = await prisma.progressEntry.findMany({
    where: { sessionId: parseId(sessionId) },
    orderBy: { createdAt: 'asc' },
  });
  return rows.map(toEntryView);
}

// Access is decided by getStudentForActor, so a parent only ever reaches their own children.
// Teacher notes and the raw entry list are never returned to parents.
export async function getProgressOverview(
  actor: Actor,
  studentId: string,
): Promise<ProgressOverview> {
  const student = await getStudentForActor(actor, studentId);
  const rows = await prisma.progressEntry.findMany({
    where: { studentId: student.id },
    include: { session: { select: { startsAt: true, localDate: true } } },
    orderBy: [{ session: { startsAt: 'asc' } }, { createdAt: 'asc' }],
  });

  const summary = summarizeProgress(
    rows.map((r) => ({
      category: r.category,
      surahNumber: r.surahNumber,
      ayahFrom: r.ayahFrom,
      ayahTo: r.ayahTo,
      topic: r.topic,
      status: r.status,
      recordedAt: r.session.startsAt,
    })),
  );

  const entries: OverviewEntry[] =
    actor.role === 'TEACHER'
      ? rows
          .slice(-30)
          .reverse()
          .map((r) => ({
            id: r.id,
            sessionId: r.sessionId,
            localDate: fromDbDate(r.session.localDate),
            category: r.category,
            reference: describeEntry(r),
            status: r.status,
            note: r.note,
          }))
      : [];

  return { student, summary, lines: describeSummary(summary), entries };
}
