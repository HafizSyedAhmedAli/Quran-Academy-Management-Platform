import { z } from 'zod';
import { OVERALL_RATINGS, REPORT_SECTIONS } from './report-rules';
import { parseMonthInput } from './report-period';

const section = z
  .string()
  .trim()
  .max(3000, 'Text is too long (3000 characters maximum)')
  .nullish()
  .transform((v) => (v ? v : null));

export const createReportDraftSchema = z
  .object({
    studentId: z.string().uuid(),
    month: z.string().transform((value, ctx) => {
      const parsed = parseMonthInput(value);
      if (!parsed) {
        ctx.addIssue({ code: 'custom', message: 'Choose a valid month (YYYY-MM)' });
        return z.NEVER;
      }
      return parsed;
    }),
  })
  .transform(({ studentId, month }) => ({ studentId, ...month }));

export const reportReviewSchema = z.object({
  quranReading: section,
  tajweed: section,
  duasSurahs: section,
  behaviorFocus: section,
  teacherComments: section,
  overallRating: z
    .enum(OVERALL_RATINGS)
    .nullish()
    .transform((v) => v ?? null),
  reviewedSections: z
    .array(z.enum(REPORT_SECTIONS))
    .max(REPORT_SECTIONS.length)
    .optional()
    .transform((v) => [...new Set(v ?? [])]),
});
