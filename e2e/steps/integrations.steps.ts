import { createHmac } from 'node:crypto';
import { expect } from '@playwright/test';
import { prisma } from '@/server/db/prisma';
import { getTokenEncryptionKey } from '@/server/config/integrations';
import type { Actor } from '@/server/domain/access-policy';
import { REPORT_SECTIONS } from '@/server/domain/report-rules';
import { encryptSecret } from '@/server/integrations/crypto/secret-box';
import { GOOGLE_SCOPE } from '@/server/integrations/google/google-connection';
import { getReportStorage } from '@/server/integrations/storage/report-storage';
import {
  createReportDraft,
  finalizeReport,
  saveReportReview,
} from '@/server/reports/report-commands';
import { Given, When, Then, type World } from './fixtures';
import { studentWithLastMonthClass } from './reports.steps';

const unique = (w: World, name: string) => `${name} ${w.suffix}`;

async function teacherActor(world: World): Promise<Actor> {
  const user = await prisma.user.findUniqueOrThrow({ where: { email: world.teacherEmail! } });
  return { userId: user.id, role: 'TEACHER' };
}

Given('Google is connected', async ({ world }) => {
  const teacher = await prisma.user.findUniqueOrThrow({ where: { email: world.teacherEmail! } });
  const refreshTokenCipher = encryptSecret('fake-refresh-token', getTokenEncryptionKey());
  await prisma.googleConnection.upsert({
    where: { userId: teacher.id },
    create: { userId: teacher.id, refreshTokenCipher, scope: GOOGLE_SCOPE },
    update: { refreshTokenCipher, scope: GOOGLE_SCOPE },
  });
});

When('the teacher creates a Google Meet link for the class', async ({ page, world }) => {
  await page.goto(`/teacher/classes/${world.sessionId}`);
  await page.getByRole('button', { name: 'Create Google Meet link' }).click();
  await expect(page.getByTestId('meet-url')).toBeVisible();
});

Then('the class shows a Google Meet link', async ({ page }) => {
  await expect(page.getByTestId('meet-url')).toContainText('https://meet.google.com/');
  await page.reload();
  await expect(page.getByTestId('meet-url')).toContainText('https://meet.google.com/');
});

When('the teacher saves the Meet link {string} manually', async ({ page, world }, url: string) => {
  await page.goto(`/teacher/classes/${world.sessionId}`);
  await page.getByLabel('Meet link (manual)').fill(url);
  await page.getByRole('button', { name: 'Save link' }).click();
  await expect(page.getByTestId('meet-url')).toBeVisible();
});

Then('the class shows the Meet link {string}', async ({ page }, url: string) => {
  await page.reload();
  await expect(page.getByTestId('meet-url')).toHaveText(url);
});

Given(
  'a student named {string} has a finalized report and a parent who opted in to WhatsApp',
  async ({ world }, name: string) => {
    const { student, fullName, month } = await studentWithLastMonthClass(world, name);
    const actor = await teacherActor(world);
    const draft = await createReportDraft(actor, { studentId: student.id, month });
    await saveReportReview(actor, draft.id, {
      overallRating: 'B',
      reviewedSections: [...REPORT_SECTIONS],
    });
    await finalizeReport(
      actor,
      draft.id,
      {},
      {
        renderPdf: async () => Buffer.from('%PDF-1.4 e2e fixture'),
        storage: getReportStorage(),
      },
    );

    const user = await prisma.user.create({
      data: {
        email: `guardian-${world.suffix}@example.com`,
        passwordHash: 'not-a-real-hash',
        role: 'PARENT',
      },
    });
    const parent = await prisma.parent.create({
      data: {
        userId: user.id,
        fullName: `Guardian ${world.suffix}`,
        whatsappNumber: '+923001234567',
        whatsappConsent: 'OPTED_IN',
        whatsappConsentAt: new Date(),
      },
    });
    await prisma.studentParent.create({ data: { studentId: student.id, parentId: parent.id } });
    world.reportIds = { ...(world.reportIds ?? {}), [fullName]: draft.id };
  },
);

When(
  'the teacher sends the report for {string} to the parent via WhatsApp',
  async ({ page, world }, name: string) => {
    await page.goto(`/teacher/reports/${world.reportIds![unique(world, name)]}`);
    await page.getByRole('button', { name: 'Send via WhatsApp' }).click();
    await expect(page.getByTestId('delivery-status')).toBeVisible();
  },
);

When('WhatsApp reports the message as {string}', async ({ page, world }, status: string) => {
  const reportId = Object.values(world.reportIds ?? {}).at(-1)!;
  const delivery = await prisma.reportDelivery.findFirstOrThrow({ where: { reportId } });
  const body = JSON.stringify({
    object: 'whatsapp_business_account',
    entry: [
      {
        id: '1',
        changes: [
          {
            field: 'messages',
            value: {
              messaging_product: 'whatsapp',
              statuses: [
                {
                  id: delivery.providerMessageId,
                  status,
                  timestamp: String(Math.floor(Date.now() / 1000)),
                  recipient_id: '923001234567',
                },
              ],
            },
          },
        ],
      },
    ],
  });
  const signature =
    'sha256=' + createHmac('sha256', process.env.WHATSAPP_APP_SECRET!).update(body).digest('hex');
  const res = await page.request.post('/api/webhooks/whatsapp', {
    data: body,
    headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': signature },
  });
  expect(res.status()).toBe(200);
});

Then('the delivery shows {string}', async ({ page }, status: string) => {
  await page.reload();
  await expect(page.getByTestId('delivery-status')).toHaveText(status);
});
