import type { DbClient } from '@/server/db/client-type';
import { fromDbDate, toDbDate, type LocalDate } from '@/server/domain/local-date';
import { computeReportFacts, type ReportFacts } from '@/server/domain/report-facts';
import { firstDayOfMonth, lastDayOfMonth } from '@/server/domain/report-period';

export async function loadReportFacts(
  db: DbClient,
  studentId: string,
  year: number,
  month: number,
  today: LocalDate,
): Promise<ReportFacts> {
  const range = {
    gte: toDbDate(firstDayOfMonth(year, month)),
    lte: toDbDate(lastDayOfMonth(year, month)),
  };

  const sessions = await db.classSession.findMany({
    where: { studentId, localDate: range },
    include: {
      attendance: { select: { status: true } },
      lesson: { select: { sabaqJadeed: true, tajweedDua: true, homeworkRemarks: true } },
    },
    orderBy: { startsAt: 'asc' },
  });

  const entries = await db.progressEntry.findMany({
    where: { studentId, session: { localDate: range } },
    include: { session: { select: { startsAt: true } } },
    orderBy: [{ session: { startsAt: 'asc' } }, { createdAt: 'asc' }],
  });

  return computeReportFacts(
    sessions.map((s) => ({
      localDate: fromDbDate(s.localDate),
      startsAt: s.startsAt,
      endsAt: s.endsAt,
      status: s.status,
      actualStart: s.actualStart,
      actualEnd: s.actualEnd,
      attendance: s.attendance?.status ?? null,
      lesson: s.lesson,
    })),
    entries.map((e) => ({
      category: e.category,
      surahNumber: e.surahNumber,
      ayahFrom: e.ayahFrom,
      ayahTo: e.ayahTo,
      topic: e.topic,
      status: e.status,
      recordedAt: e.session.startsAt,
    })),
    today,
  );
}
