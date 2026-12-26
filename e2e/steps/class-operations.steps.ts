import { endSession, saveLessonRecord, startSession } from '@/server/classes/class-commands';
import { prisma } from '@/server/db/prisma';
import type { Actor } from '@/server/domain/access-policy';
import { isoWeekday, localDateOf, toDbDate } from '@/server/domain/local-date';
import { createSchedules } from '@/server/schedules/schedule-commands';
import { APP_TIMEZONE } from '@/shared/config/app';
import { expect } from '@playwright/test';
import { Given, Then, When, type World } from './fixtures';

const unique = (w: World, name: string) => `${name} ${w.suffix}`;

async function teacherActor(world: World): Promise<Actor> {
  const user = await prisma.user.findUniqueOrThrow({ where: { email: world.teacherEmail! } });
  return { userId: user.id, role: 'TEACHER' };
}

// Creates a student with a class scheduled for today and returns the generated session id.
async function studentWithClassToday(world: World, name: string): Promise<string> {
  const fullName = unique(world, name);
  const student = await prisma.student.create({ data: { fullName } });
  world.studentNames = [...(world.studentNames ?? []), fullName];
  const today = localDateOf(new Date(), APP_TIMEZONE);
  await createSchedules(await teacherActor(world), {
    studentId: student.id,
    weekdays: [isoWeekday(today)],
    startTime: '19:00',
    durationMinutes: 30,
    effectiveFrom: today,
  });
  const session = await prisma.classSession.findFirstOrThrow({
    where: { studentId: student.id, localDate: toDbDate(today) },
  });
  return session.id;
}

Given('a student named {string} has a class scheduled today', async ({ world }, name: string) => {
  world.sessionId = await studentWithClassToday(world, name);
});

Given(
  'a student named {string} has a completed class with homework {string} and behavior note {string}',
  async ({ world }, name: string, homework: string, behavior: string) => {
    const sessionId = await studentWithClassToday(world, name);
    const actor = await teacherActor(world);
    const t0 = new Date();
    await startSession(actor, sessionId, { now: t0 });
    await endSession(
      actor,
      sessionId,
      { attendance: 'PRESENT' },
      { now: new Date(t0.getTime() + 30 * 60_000) },
    );
    await saveLessonRecord(actor, sessionId, {
      sabaqJadeed: 'Surah Al-Fatiha',
      homeworkRemarks: homework,
      behaviorFocus: behavior,
    });
  },
);

When('the teacher starts the class', async ({ page, world }) => {
  await page.goto(`/teacher/classes/${world.sessionId}`);
  await page.getByRole('button', { name: 'Start class' }).click();
  await expect(page.getByTestId('session-status')).toHaveText('IN_PROGRESS');
});

When('the teacher ends the class marking the student {string}', async ({ page }, label: string) => {
  await page.getByLabel('Attendance', { exact: true }).selectOption({ label });
  await page.getByRole('button', { name: 'End class' }).click();
  await expect(page.getByTestId('session-status')).toHaveText('COMPLETED');
});

When(
  'the teacher records the lesson with sabaq {string} and homework {string}',
  async ({ page }, sabaq: string, homework: string) => {
    await page.getByLabel('Sabaq Jadeed').fill(sabaq);
    await page.getByLabel('Homework / Remarks').fill(homework);
    await page.getByRole('button', { name: 'Save lesson' }).click();
    await expect(page.getByTestId('lesson-saved')).toBeVisible();
  },
);

Then('the class shows attendance {string}', async ({ page }, status: string) => {
  await expect(page.getByTestId('attendance-status')).toHaveText(status);
});

Then('the lesson is saved with sabaq {string}', async ({ page }, sabaq: string) => {
  await page.reload();
  await expect(page.getByLabel('Sabaq Jadeed')).toHaveValue(sabaq);
});

When('the parent opens the page for {string}', async ({ page, world }, name: string) => {
  const student = await prisma.student.findFirstOrThrow({
    where: { fullName: unique(world, name) },
  });
  await page.goto(`/parent/students/${student.id}`);
});

Then(
  'the parent sees attendance {string} and homework {string}',
  async ({ page }, attendance: string, homework: string) => {
    const item = page.getByTestId('history-item');
    await expect(item).toHaveCount(1);
    await expect(item).toContainText(attendance);
    await expect(item).toContainText(homework);
  },
);

Then('the parent does not see {string}', async ({ page }, text: string) => {
  await expect(page.locator('body')).not.toContainText(text);
});
