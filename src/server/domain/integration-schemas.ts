import { z } from 'zod';

const note = z
  .string()
  .trim()
  .max(200, 'Note is too long')
  .nullish()
  .transform((v) => (v ? v : null));

export const whatsappConsentSchema = z.object({
  status: z.enum(['OPTED_IN', 'OPTED_OUT']),
  note,
});

export const manualMeetLinkSchema = z.object({
  url: z
    .string()
    .trim()
    .max(300, 'Link is too long')
    .regex(
      /^https:\/\/meet\.google\.com\/[a-z0-9-]+(\?\S*)?$/i,
      'Enter a Google Meet link like https://meet.google.com/abc-defg-hij',
    ),
});

export const sendReportSchema = z.object({ parentId: z.string().uuid() });
export const manualShareSchema = z.object({ parentId: z.string().uuid(), note });
