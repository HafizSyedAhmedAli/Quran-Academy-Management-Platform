import { ValidationError } from './errors';
import type { LocalDate } from './local-date';
import { lastDayOfMonth } from './report-period';

export const REPORT_SECTIONS = [
  'QURAN_READING',
  'TAJWEED',
  'DUAS_SURAHS',
  'BEHAVIOR_FOCUS',
  'TEACHER_COMMENTS',
] as const;
export type ReportSection = (typeof REPORT_SECTIONS)[number];

export const SECTION_LABELS: Record<ReportSection, string> = {
  QURAN_READING: 'Quran Reading',
  TAJWEED: 'Tajweed',
  DUAS_SURAHS: 'Duas / Surahs',
  BEHAVIOR_FOCUS: 'Behavior / Focus',
  TEACHER_COMMENTS: 'Teacher comments',
};

export const OVERALL_RATINGS = ['A', 'B', 'C', 'D'] as const;
export type OverallRating = (typeof OVERALL_RATINGS)[number];

export const RATING_LABELS: Record<OverallRating, string> = {
  A: 'Excellent',
  B: 'Good',
  C: 'Needs Improvement',
  D: 'Requires Attention',
};

export type FinalizeCheck = {
  reviewedSections: readonly string[];
  overallRating: OverallRating | null;
  year: number;
  month: number;
  today: LocalDate;
  unrecordedSessions: number;
};

export function finalizeBlockers(i: FinalizeCheck): string[] {
  const blockers: string[] = [];

  const missing = REPORT_SECTIONS.filter((s) => !i.reviewedSections.includes(s));
  if (missing.length > 0) {
    blockers.push(`Review and confirm: ${missing.map((s) => SECTION_LABELS[s]).join(', ')}`);
  }
  if (i.overallRating === null) blockers.push('Choose an overall rating');

  const last = lastDayOfMonth(i.year, i.month);
  if (i.today < last)
    blockers.push(`The month is not over yet. You can finalize on or after ${last}`);

  if (i.unrecordedSessions > 0) {
    const n = i.unrecordedSessions;
    blockers.push(`${n} past ${n === 1 ? 'class has' : 'classes have'} no attendance recorded`);
  }
  return blockers;
}

export function assertCanFinalize(i: FinalizeCheck): void {
  const blockers = finalizeBlockers(i);
  if (blockers.length > 0) throw new ValidationError(blockers.join('. '));
}
