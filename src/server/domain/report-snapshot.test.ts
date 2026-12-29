import { describe, it, expect } from 'vitest';
import { computeReportFacts } from './report-facts';
import { buildReportSnapshot, reportSnapshotSchema } from './report-snapshot';

const facts = computeReportFacts([], [], '2026-12-05');
const input = {
  student: { id: '00000000-0000-4000-8000-000000000001', fullName: 'Ali Khan' },
  academyName: 'Quran Academy',
  teacherName: 'Teacher',
  year: 2026,
  month: 11,
  version: 2,
  facts,
  review: {
    quranReading: 'Fatiha',
    tajweed: null,
    duasSurahs: null,
    behaviorFocus: 'Attentive',
    teacherComments: 'Good',
    overallRating: 'A' as const,
  },
  finalizedAt: new Date('2026-12-05T08:00:00Z'),
};

describe('buildReportSnapshot', () => {
  it('captures the period, version, facts and the teacher’s review', () => {
    const s = buildReportSnapshot(input);
    expect(s.schemaVersion).toBe(1);
    expect(s.version).toBe(2);
    expect(s.period).toEqual({ year: 2026, month: 11, label: 'November 2026' });
    expect(s.student.fullName).toBe('Ali Khan');
    expect(s.review).toEqual(input.review);
    expect(s.finalizedAt).toBe('2026-12-05T08:00:00.000Z');
  });

  it('is plain JSON that parses back to the same value', () => {
    const s = buildReportSnapshot(input);
    expect(reportSnapshotSchema.parse(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  it('rejects a snapshot that is malformed or from an unknown schema version', () => {
    const s = buildReportSnapshot(input);
    expect(reportSnapshotSchema.safeParse({ ...s, schemaVersion: 2 }).success).toBe(false);
    expect(
      reportSnapshotSchema.safeParse({ ...s, review: { ...s.review, overallRating: 'E' } }).success,
    ).toBe(false);
    expect(reportSnapshotSchema.safeParse({}).success).toBe(false);
  });

  it('still reads snapshots frozen before class level existed, and accepts one with a class level', () => {
    const s = buildReportSnapshot(input);
    expect(reportSnapshotSchema.safeParse(s).success).toBe(true);
    expect(
      reportSnapshotSchema.parse({ ...s, student: { ...s.student, classLevel: 'Grade 5' } }).student
        .classLevel,
    ).toBe('Grade 5');
    expect(
      reportSnapshotSchema.parse({ ...s, student: { ...s.student, classLevel: null } }).student
        .classLevel,
    ).toBeNull();
  });
});
