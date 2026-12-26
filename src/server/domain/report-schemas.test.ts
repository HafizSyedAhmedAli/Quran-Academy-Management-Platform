import { describe, it, expect } from 'vitest';
import { createReportDraftSchema, reportReviewSchema } from './report-schemas';

const id = '00000000-0000-4000-8000-000000000001';

describe('createReportDraftSchema', () => {
  it('splits the month into year and month', () => {
    expect(createReportDraftSchema.parse({ studentId: id, month: '2026-11' })).toEqual({
      studentId: id,
      year: 2026,
      month: 11,
    });
  });
  it('rejects bad months and student ids', () => {
    expect(createReportDraftSchema.safeParse({ studentId: id, month: '2026-13' }).success).toBe(
      false,
    );
    expect(createReportDraftSchema.safeParse({ studentId: 'x', month: '2026-11' }).success).toBe(
      false,
    );
  });
});

describe('reportReviewSchema', () => {
  it('trims text, turns blanks into null and dedupes reviewed sections', () => {
    const r = reportReviewSchema.parse({
      quranReading: '  Fatiha ',
      tajweed: '   ',
      overallRating: 'B',
      reviewedSections: ['TAJWEED', 'TAJWEED', 'QURAN_READING'],
    });
    expect(r).toEqual({
      quranReading: 'Fatiha',
      tajweed: null,
      duasSurahs: null,
      behaviorFocus: null,
      teacherComments: null,
      overallRating: 'B',
      reviewedSections: ['TAJWEED', 'QURAN_READING'],
    });
  });

  it('allows a missing rating and missing sections', () => {
    const r = reportReviewSchema.parse({});
    expect(r.overallRating).toBeNull();
    expect(r.reviewedSections).toEqual([]);
  });

  it('rejects an invalid rating, unknown section and over-long text', () => {
    expect(reportReviewSchema.safeParse({ overallRating: 'E' }).success).toBe(false);
    expect(reportReviewSchema.safeParse({ reviewedSections: ['OTHER'] }).success).toBe(false);
    expect(reportReviewSchema.safeParse({ teacherComments: 'x'.repeat(3001) }).success).toBe(false);
  });
});
