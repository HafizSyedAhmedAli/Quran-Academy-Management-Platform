import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

const testDir = defineBddConfig({
  features: 'e2e/features/*.feature',
  steps: 'e2e/steps/*.ts',
});

export default defineConfig({
  testDir,
  timeout: 90_000, // cold dev compiles plus a real Chromium PDF render
  expect: { timeout: 15_000 },
  use: { baseURL: 'http://localhost:3000' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // Not `bun run dev`: that also starts, migrates and seeds the dev database.
      command: 'bunx next dev',
      url: 'http://localhost:3000',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'bun e2e/support/fake-providers.ts',
      url: 'http://localhost:4010/__health',
      reuseExistingServer: !process.env.CI,
    },
  ],
});
