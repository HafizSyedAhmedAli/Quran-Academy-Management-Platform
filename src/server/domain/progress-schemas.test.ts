import { describe, it, expect } from 'vitest';
import { progressCreateSchema, progressUpdateSchema } from './progress-schemas';

const quran = {
  category: 'QURAN_READING',
  surahNumber: 1,
  ayahFrom: 1,
  ayahTo: 7,
  status: 'COMPLETED',
};
const ok = (v: unknown) => progressCreateSchema.safeParse(v).success;

describe('progressCreateSchema', () => {
  it('accepts a valid Quran reading entry and normalizes optional fields to null', () => {
    expect(progressCreateSchema.parse({ ...quran, note: '  good ' })).toEqual({
      category: 'QURAN_READING',
      surahNumber: 1,
      ayahFrom: 1,
      ayahTo: 7,
      topic: null,
      status: 'COMPLETED',
      note: 'good',
    });
    expect(progressCreateSchema.parse({ ...quran, note: '  ' }).note).toBeNull();
  });

  it('validates ayah ranges against the surah', () => {
    expect(ok({ ...quran, ayahTo: 8 })).toBe(false); // Al-Fatihah has 7 ayat
    expect(ok({ ...quran, ayahFrom: 5, ayahTo: 3 })).toBe(false);
    expect(ok({ ...quran, ayahFrom: 0 })).toBe(false);
    expect(ok({ ...quran, surahNumber: 115 })).toBe(false);
    expect(ok({ ...quran, surahNumber: 2, ayahFrom: 1, ayahTo: 286 })).toBe(true);
  });

  it('requires all three surah fields or none', () => {
    expect(ok({ ...quran, ayahTo: null })).toBe(false);
    expect(ok({ category: 'QURAN_READING', status: 'COMPLETED' })).toBe(false);
  });

  it('Quran reading uses a surah range, never a topic', () => {
    expect(ok({ ...quran, topic: 'Ikhfa' })).toBe(false);
  });

  it('Tajweed needs a topic and no surah range', () => {
    expect(ok({ category: 'TAJWEED', topic: 'Ikhfa', status: 'IN_PROGRESS' })).toBe(true);
    expect(ok({ category: 'TAJWEED', status: 'IN_PROGRESS' })).toBe(false);
    expect(ok({ category: 'TAJWEED', topic: '   ', status: 'IN_PROGRESS' })).toBe(false);
    expect(ok({ ...quran, category: 'TAJWEED', topic: 'Ikhfa' })).toBe(false);
  });

  it('Duas / Surahs needs exactly one of a surah range or a dua name', () => {
    expect(ok({ category: 'DUA_SURAH', topic: 'Dua before eating', status: 'COMPLETED' })).toBe(
      true,
    );
    expect(ok({ ...quran, category: 'DUA_SURAH' })).toBe(true);
    expect(ok({ ...quran, category: 'DUA_SURAH', topic: 'Dua' })).toBe(false);
    expect(ok({ category: 'DUA_SURAH', status: 'COMPLETED' })).toBe(false);
  });

  it('rejects unknown categories and statuses, and over-long text', () => {
    expect(ok({ ...quran, category: 'OTHER' })).toBe(false);
    expect(ok({ ...quran, status: 'MASTERED' })).toBe(false);
    expect(ok({ ...quran, note: 'x'.repeat(1001) })).toBe(false);
    expect(ok({ category: 'TAJWEED', topic: 'x'.repeat(121), status: 'COMPLETED' })).toBe(false);
  });
});

describe('progressUpdateSchema', () => {
  it('accepts a status, a note, or both, and clears a blank note', () => {
    expect(progressUpdateSchema.parse({ status: 'COMPLETED' })).toEqual({
      status: 'COMPLETED',
      note: undefined,
    });
    expect(progressUpdateSchema.parse({ note: ' hi ' })).toEqual({ status: undefined, note: 'hi' });
    expect(progressUpdateSchema.parse({ note: '' }).note).toBeNull();
    expect(progressUpdateSchema.parse({ note: null }).note).toBeNull();
  });

  it('rejects an empty update and invalid values', () => {
    expect(progressUpdateSchema.safeParse({}).success).toBe(false);
    expect(progressUpdateSchema.safeParse({ status: 'MASTERED' }).success).toBe(false);
    expect(progressUpdateSchema.safeParse({ note: 'x'.repeat(1001) }).success).toBe(false);
  });
});
