import { prisma } from '../src/server/db/prisma';
import {
  addDays,
  isoWeekday,
  localDateOf,
  toDbDate,
  zonedTimeToUtc,
} from '../src/server/domain/local-date';
import { firstDayOfMonth, previousMonth } from '../src/server/domain/report-period';
import { APP_TIMEZONE } from '../src/shared/config/app';

async function main() {
  const dbName = new URL(process.env.DATABASE_URL ?? '').pathname.slice(1);
  if (dbName !== 'quran_academy_dev') throw new Error(`Refusing to seed "${dbName}"`);

  const ali = await prisma.student.findFirstOrThrow({ where: { fullName: 'Ali Khan' } });
  const { year, month } = previousMonth(localDateOf(new Date(), APP_TIMEZONE));
  const first = addDays(firstDayOfMonth(year, month), 1);

  const effectiveFrom = toDbDate(first);
  const schedule =
    (await prisma.classSchedule.findFirst({ where: { studentId: ali.id, effectiveFrom } })) ??
    (await prisma.classSchedule.create({
      data: {
        studentId: ali.id,
        weekday: isoWeekday(first),
        startMinute: 19 * 60,
        durationMinutes: 30,
        effectiveFrom,
      },
    }));

  const outcomes = ['PRESENT', 'PRESENT', 'STUDENT_ABSENT', 'PRESENT'] as const;
  for (let i = 0; i < outcomes.length; i++) {
    const date = addDays(first, i * 7);
    const localDate = toDbDate(date);
    if (await prisma.classSession.findFirst({ where: { scheduleId: schedule.id, localDate } }))
      continue;

    const outcome = outcomes[i] ?? 'PRESENT';
    const startsAt = zonedTimeToUtc(date, 19 * 60, APP_TIMEZONE);
    const endsAt = new Date(startsAt.getTime() + 30 * 60_000);
    const session = await prisma.classSession.create({
      data: {
        scheduleId: schedule.id,
        studentId: ali.id,
        localDate,
        startsAt,
        endsAt,
        status: 'COMPLETED',
        // Two classes have real start/end times; the rest exercise the "estimated" label.
        ...(i < 2
          ? { actualStart: startsAt, actualEnd: new Date(startsAt.getTime() + 28 * 60_000) }
          : {}),
      },
    });
    await prisma.attendance.create({ data: { sessionId: session.id, status: outcome } });
    if (outcome === 'PRESENT') {
      await prisma.lessonRecord.create({
        data: { sessionId: session.id, sabaqJadeed: `Lesson ${i + 1}`, homeworkRemarks: 'Revise' },
      });
      await prisma.progressEntry.create({
        data: {
          sessionId: session.id,
          studentId: ali.id,
          category: 'QURAN_READING',
          surahNumber: 2,
          ayahFrom: i * 5 + 1,
          ayahTo: i * 5 + 5,
          status: 'COMPLETED',
        },
      });
    }
  }
  console.log(
    `Seeded last month's classes for Ali Khan (${year}-${String(month).padStart(2, '0')}).`,
  );
}

main().finally(() => prisma.$disconnect());
