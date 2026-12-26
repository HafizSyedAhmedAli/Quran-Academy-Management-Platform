import { z } from 'zod';
import { surahByNumber } from '@/shared/config/surahs';
import { PROGRESS_CATEGORIES, PROGRESS_STATUSES } from './progress-rules';

const optionalInt = z
  .number()
  .int()
  .nullish()
  .transform((v) => v ?? null);

const optionalText = (max: number, tooLong: string) =>
  z
    .string()
    .trim()
    .max(max, tooLong)
    .nullish()
    .transform((v) => (v ? v : null));

export const progressCreateSchema = z
  .object({
    category: z.enum(PROGRESS_CATEGORIES),
    surahNumber: optionalInt,
    ayahFrom: optionalInt,
    ayahTo: optionalInt,
    topic: optionalText(120, 'Topic is too long'),
    status: z.enum(PROGRESS_STATUSES),
    note: optionalText(1000, 'Note is too long'),
  })
  .superRefine((v, ctx) => {
    const { surahNumber, ayahFrom, ayahTo, topic } = v;
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    const complete = surahNumber !== null && ayahFrom !== null && ayahTo !== null;
    const partial = !complete && (surahNumber !== null || ayahFrom !== null || ayahTo !== null);

    if (partial) {
      fail('Choose the surah and both ayah numbers');
      return;
    }
    if (complete) {
      const surah = surahByNumber(surahNumber);
      if (!surah) fail('Unknown surah');
      else if (ayahFrom < 1 || ayahFrom > ayahTo)
        fail('The first ayah cannot be after the last ayah');
      else if (ayahTo > surah.ayahCount) fail(`${surah.name} has only ${surah.ayahCount} ayat`);
    }

    if (v.category === 'QURAN_READING') {
      if (!complete) fail('Choose a surah and an ayah range');
      if (topic !== null) fail('Quran reading uses a surah range, not a topic');
    } else if (v.category === 'TAJWEED') {
      if (topic === null) fail('Enter the tajweed rule or topic');
      if (complete) fail('Tajweed entries use a topic, not a surah range');
    } else if (complete === (topic !== null)) {
      fail('Enter either a surah range or a dua/kalima name');
    }
  });

export const progressUpdateSchema = z
  .object({
    status: z.enum(PROGRESS_STATUSES).optional(),
    note: z.string().trim().max(1000, 'Note is too long').nullish(),
  })
  .refine((v) => v.status !== undefined || v.note !== undefined, { message: 'Nothing to update' })
  .transform((v) => ({
    status: v.status,
    note: v.note === undefined ? undefined : v.note || null,
  }));
