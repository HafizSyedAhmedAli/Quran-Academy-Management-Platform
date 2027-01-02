import { choose } from './controls';
import { expect } from '@playwright/test';
import { prisma } from '@/server/db/prisma';
import type { Actor } from '@/server/domain/access-policy';
import { isoWeekday, localDateOf, toDbDate, zonedTimeToUtc } from '@/server/domain/local-date';
import { firstDayOfMonth, monthKey, previousMonth } from '@/server/domain/report-period';
import { REPORT_SECTIONS } from '@/server/domain/report-rules';
import { getReportStorage } from '@/server/integrations/storage/report-storage';
import {
  createReportDraft,
  finalizeReport,
  saveReportReview,
} from '@/server/reports/report-commands';
import { APP_TIMEZONE } from '@/shared/config/app';
import { Given, When, Then, type World } from './fixtures';

const unique = (w: World, name: string) => `${name} ${w.suffix}`;

async function teacherActor(world: World): Promise<Actor> {
  const user = await prisma.user.findUniqueOrThrow({ where: { email: world.teacherEmail! } });
  return { userId: user.id, role: 'TEACHER' };
}

// A student with one attended class (with a lesson) on the first day of last month.
export async function studentWithLastMonthClass(world: World, name: string) {
  const fullName = unique(world, name);
  const student = await prisma.student.create({ data: { fullName } });
  world.studentNames = [...(world.studentNames ?? []), fullName];

  const { year, month } = previousMonth(localDateOf(new Date(), APP_TIMEZONE));
  const date = firstDayOfMonth(year, month);
  const startsAt = zonedTimeToUtc(date, 19 * 60, APP_TIMEZONE);
  const endsAt = new Date(startsAt.getTime() + 30 * 60_000);

  const schedule = await prisma.classSchedule.create({
    data: {
      studentId: student.id,
      weekday: isoWeekday(date),
      startMinute: 19 * 60,
      durationMinutes: 30,
      effectiveFrom: toDbDate(date),
    },
  });
  const session = await prisma.classSession.create({
    data: {
      scheduleId: schedule.id,
      studentId: student.id,
      localDate: toDbDate(date),
      startsAt,
      endsAt,
      status: 'COMPLETED',
      actualStart: startsAt,
      actualEnd: endsAt,
    },
  });
  await prisma.attendance.create({ data: { sessionId: session.id, status: 'PRESENT' } });
  await prisma.lessonRecord.create({
    data: { sessionId: session.id, sabaqJadeed: 'Surah Al-Fatihah', homeworkRemarks: 'Revise' },
  });
  return { student, fullName, month: monthKey(year, month) };
}

Given('a student named {string} had a class last month', async ({ world }, name: string) => {
  await studentWithLastMonthClass(world, name);
});

Given(
  'a student named {string} has a finalized report for last month',
  async ({ world }, name: string) => {
    const { student, fullName, month } = await studentWithLastMonthClass(world, name);
    const actor = await teacherActor(world);
    const draft = await createReportDraft(actor, { studentId: student.id, month });
    await saveReportReview(actor, draft.id, {
      quranReading: 'Al-Fatihah',
      overallRating: 'B',
      reviewedSections: [...REPORT_SECTIONS],
    });
    // A fake renderer keeps this fixture fast; the full Chromium path is covered by the UI scenario.
    await finalizeReport(
      actor,
      draft.id,
      {},
      {
        renderPdf: async () => Buffer.from('%PDF-1.4 e2e fixture'),
        storage: getReportStorage(),
      },
    );
    world.reportIds = { ...(world.reportIds ?? {}), [fullName]: draft.id };
  },
);

When(
  'the teacher opens the report for last month for {string}',
  async ({ page, world }, name: string) => {
    const { year, month } = previousMonth(localDateOf(new Date(), APP_TIMEZONE));
    await page.goto('/teacher/students');
    await page.getByRole('link', { name: unique(world, name) }).click();
    await page.getByRole('link', { name: 'Reports', exact: true }).click();
    await page.getByLabel('Month').click();
    // The picker opens on the year of the preselected month, which is last month.
    await page.locator(`[data-month="${monthKey(year, month)}"]`).click();
    await page.getByRole('button', { name: 'Open report' }).click();
    await page.waitForURL('**/teacher/reports/*');
    await expect(page.getByTestId('report-status')).toHaveText('DRAFT');
  },
);

When(
  'the teacher reviews every section, rates the month {string} and finalizes the report',
  async ({ page }, rating: string) => {
    await page.getByLabel('Behavior / Focus', { exact: true }).fill('Attentive and focused');
    await page.getByLabel('Teacher comments', { exact: true }).fill('A good month.');
    for (const label of [
      'Quran Reading',
      'Tajweed',
      'Duas / Surahs',
      'Behavior / Focus',
      'Teacher comments',
    ]) {
      await page.getByLabel(`I have reviewed ${label}`).check();
    }
    await choose(page, 'Overall rating', new RegExp(`^${rating}:`));
    await page.getByRole('button', { name: 'Finalize report' }).click();
    await expect(page.getByTestId('report-status')).toHaveText('FINALIZED', { timeout: 60_000 });
  },
);

Then('the finalized report can be downloaded as a PDF', async ({ page }) => {
  const href = await page.getByTestId('download-pdf').getAttribute('href');
  const res = await page.request.get(href!);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('application/pdf');
  expect((await res.body()).subarray(0, 5).toString()).toBe('%PDF-');
});

Then('the parent can download the report for {string}', async ({ page, world }, name: string) => {
  const res = await page.request.get(`/api/reports/${world.reportIds![unique(world, name)]}/pdf`);
  expect(res.status()).toBe(200);
  expect((await res.body()).subarray(0, 5).toString()).toBe('%PDF-');
});

Then(
  'the parent cannot download the report for {string}',
  async ({ page, world }, name: string) => {
    const res = await page.request.get(`/api/reports/${world.reportIds![unique(world, name)]}/pdf`);
    expect(res.status()).toBe(404);
  },
);
