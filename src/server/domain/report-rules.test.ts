import { describe, it, expect } from 'vitest';
import { ValidationError } from './errors';
import { assertCanFinalize, finalizeBlockers, REPORT_SECTIONS } from './report-rules';

const ok = {
  reviewedSections: [...REPORT_SECTIONS],
  overallRating: 'B' as const,
  year: 2026,
  month: 11,
  today: '2026-12-01',
  unrecordedSessions: 0,
};

describe('finalizeBlockers', () => {
  it('has no blockers when everything is reviewed, rated, over and recorded', () => {
    expect(finalizeBlockers(ok)).toEqual([]);
    expect(() => assertCanFinalize(ok)).not.toThrow();
  });

  it('allows finalizing on the last day of the month', () => {
    expect(finalizeBlockers({ ...ok, today: '2026-11-30' })).toEqual([]);
  });

  it('names every section that has not been reviewed', () => {
    const blockers = finalizeBlockers({ ...ok, reviewedSections: ['QURAN_READING', 'TAJWEED'] });
    expect(blockers).toHaveLength(1);
    expect(blockers[0]).toContain('Duas / Surahs');
    expect(blockers[0]).toContain('Behavior / Focus');
    expect(blockers[0]).toContain('Teacher comments');
    expect(blockers[0]).not.toContain('Quran Reading');
  });

  it('requires an overall rating', () => {
    expect(finalizeBlockers({ ...ok, overallRating: null })).toEqual(['Choose an overall rating']);
  });

  it('refuses before the month is over', () => {
    expect(finalizeBlockers({ ...ok, today: '2026-11-29' })[0]).toContain('not over yet');
  });

  it('refuses while past classes have no attendance recorded', () => {
    expect(finalizeBlockers({ ...ok, unrecordedSessions: 1 })[0]).toContain(
      '1 past class has no attendance recorded',
    );
    expect(finalizeBlockers({ ...ok, unrecordedSessions: 3 })[0]).toContain(
      '3 past classes have no attendance recorded',
    );
  });

  it('reports all blockers together and throws a ValidationError', () => {
    const input = {
      ...ok,
      reviewedSections: [],
      overallRating: null,
      today: '2026-11-10',
      unrecordedSessions: 2,
    };
    expect(finalizeBlockers(input)).toHaveLength(4);
    expect(() => assertCanFinalize(input)).toThrow(ValidationError);
  });
});
