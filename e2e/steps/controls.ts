import type { Page } from '@playwright/test';

/** Picks an option from one of the app's dropdowns. */
export async function choose(page: Page, field: string, option: string | RegExp) {
  await page.getByLabel(field, { exact: true }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

/** Picks a day ("YYYY-MM-DD") from a date picker. The day must be in the shown month's grid. */
export async function pickDate(page: Page, field: string, day: string) {
  await page.getByLabel(field).click();
  const [year, month] = day.split('-').map(Number);
  const monthName = new Date(year, month - 1).toLocaleString('en-US', { month: 'long' });
  await choose(page, 'Year of the calendar', String(year));
  await choose(page, 'Month of the calendar', monthName);
  await page.locator(`[data-day="${day}"]:not([data-outside]) button`).click();
}
