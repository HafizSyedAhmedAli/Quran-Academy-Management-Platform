import { expect } from '@playwright/test';
import { prisma } from '@/server/db/prisma';
import type { Actor } from '@/server/domain/access-policy';
import { isoWeekday, localDateOf, toDbDate } from '@/server/domain/local-date';
import { endSession, startSession } from '@/server/classes/class-commands';
import { addProgressEntry } from '@/server/progress/progress-commands';
import { createSchedules } from '@/server/schedules/schedule-commands';
import { APP_TIMEZONE } from '@/shared/config/app';
import { Given, When, Then, type World } from './fixtures';

const unique = (w: World, name: string) => `${name} ${w.suffix}`;

async function teacherActor(world: World): Promise<Actor> {
  const user = await prisma.user.findUniqueOrThrow({ where: { email: world.teacherEmail! } });
  return { userId: user.id, role: 'TEACHER' };
}

// A student with a class today that was started and ended with attendance PRESENT.
async function completedClass(world: World, name: string) {
  const fullName = unique(world, name);
  const student = await prisma.student.create({ data: { fullName } });
  world.studentNames = [...(world.studentNames ?? []), fullName];
  const actor = await teacherActor(world);
  const today = localDateOf(new Date(), APP_TIMEZONE);
  await createSchedules(actor, {
    studentId: student.id,
    weekdays: [isoWeekday(today)],
    startTime: '19:00',
    durationMinutes: 30,
    effectiveFrom: today,
  });
  const session = await prisma.classSession.findFirstOrThrow({
    where: { studentId: student.id, localDate: toDbDate(today) },
  });
  const t0 = new Date();
  await startSession(actor, session.id, { now: t0 });
  await endSession(
    actor,
    session.id,
    { attendance: 'PRESENT' },
    { now: new Date(t0.getTime() + 30 * 60_000) },
  );
  return { actor, student, sessionId: session.id };
}

Given('a student named {string} has a completed class', async ({ world }, name: string) => {
  world.sessionId = (await completedClass(world, name)).sessionId;
});

Given(
  'a student named {string} has a completed class with progress on surah {int} ayat {int} to {int} and teacher note {string}',
  async ({ world }, name: string, surah: number, from: number, to: number, note: string) => {
    const { actor, sessionId } = await completedClass(world, name);
    await addProgressEntry(actor, sessionId, {
      category: 'QURAN_READING',
      surahNumber: surah,
      ayahFrom: from,
      ayahTo: to,
      status: 'IN_PROGRESS',
      note,
    });
  },
);

When(
  'the teacher records Quran reading progress for surah {int} ayat {int} to {int} as {string}',
  async ({ page, world }, surah: number, from: number, to: number, status: string) => {
    await page.goto(`/teacher/classes/${world.sessionId}`);
    await page.getByLabel('Category', { exact: true }).selectOption('QURAN_READING');
    await page.getByLabel('Surah', { exact: true }).selectOption(String(surah));
    await page.getByLabel('From ayah').fill(String(from));
    await page.getByLabel('To ayah').fill(String(to));
    await page.getByLabel('Status', { exact: true }).selectOption({ label: status });
    await page.getByRole('button', { name: 'Add progress' }).click();
    await expect(page.getByTestId('progress-item')).toHaveCount(1);
  },
);

Then(
  'the progress overview for {string} shows {string}',
  async ({ page, world }, name: string, line: string) => {
    const student = await prisma.student.findFirstOrThrow({
      where: { fullName: unique(world, name) },
    });
    await page.goto(`/teacher/students/${student.id}/progress`);
    await expect(page.getByTestId('progress-line').filter({ hasText: line })).toBeVisible();
  },
);

Then('the parent sees progress {string}', async ({ page }, line: string) => {
  await expect(page.getByTestId('progress-line').filter({ hasText: line })).toBeVisible();
});
