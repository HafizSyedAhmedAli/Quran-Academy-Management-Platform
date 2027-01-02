import { expect } from '@playwright/test';
import { When, Then, type World } from './fixtures';

const unique = (w: World, name: string) => `${name} ${w.suffix}`;

async function openStudent(page: import('@playwright/test').Page, world: World, name: string) {
  await page.goto('/teacher/students');
  await page.getByRole('link', { name: unique(world, name) }).click();
}

When(
  'the teacher sets the class level of {string} to {string}',
  async ({ page, world }, name: string, level: string) => {
    await openStudent(page, world, name);
    await page.getByLabel('Class / level').fill(level);
    const saved = page.waitForResponse(
      (res) =>
        res.request().method() === 'PATCH' &&
        /^\/api\/students\/[^/]+$/.test(new URL(res.url()).pathname),
    );
    await page.getByRole('button', { name: 'Save changes' }).click();
    expect((await saved).ok()).toBe(true);
  },
);

Then(
  'the class level of {string} is {string}',
  async ({ page, world }, name: string, level: string) => {
    await openStudent(page, world, name);
    await expect(page.getByLabel('Class / level')).toHaveValue(level);
  },
);
