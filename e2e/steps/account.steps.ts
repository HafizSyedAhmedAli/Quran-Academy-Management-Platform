import { expect } from '@playwright/test';
import { When, Then } from './fixtures';

// The password used by the existing "a parent is authenticated" step.
const ORIGINAL_PASSWORD = 'E2e#Passw0rd';

When('the parent changes their password to {string}', async ({ page }, newPassword: string) => {
  await page.goto('/account');
  await page.getByLabel('Current password').fill(ORIGINAL_PASSWORD);
  await page.getByLabel('New password', { exact: true }).fill(newPassword);
  await page.getByLabel('Confirm new password').fill(newPassword);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByTestId('password-changed')).toBeVisible();
});

Then('the old password no longer works', async ({ page, world }) => {
  await page.context().clearCookies();
  await page.goto('/login');
  await page.getByLabel('Email').fill(world.email);
  await page.getByLabel('Password').fill(ORIGINAL_PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Invalid email or password' }),
  ).toBeVisible();
});

Then(
  'the parent can log in with the new password {string}',
  async ({ page, world }, newPassword: string) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(world.email);
    await page.getByLabel('Password').fill(newPassword);
    await page.getByRole('button', { name: 'Log in' }).click();
    await page.waitForURL('**/parent');
  },
);
