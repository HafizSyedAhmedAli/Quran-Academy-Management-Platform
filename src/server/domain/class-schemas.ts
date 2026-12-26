import { z } from 'zod';
import { ATTENDANCE_STATUSES } from './class-rules';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .nullish()
    .transform((v) => (v ? v : null));

export const endSessionSchema = z.object({
  attendance: z.enum(['PRESENT', 'STUDENT_ABSENT']),
  remarks: optionalText(500),
});

export const recordAttendanceSchema = z.object({
  status: z.enum(ATTENDANCE_STATUSES),
  remarks: optionalText(500),
});

export const lessonSchema = z
  .object({
    sabaqJadeed: optionalText(2000),
    tajweedDua: optionalText(2000),
    homeworkRemarks: optionalText(2000),
    behaviorFocus: optionalText(2000),
  })
  .refine((v) => Object.values(v).some((x) => x !== null), {
    message: 'Enter at least one lesson field',
  });
