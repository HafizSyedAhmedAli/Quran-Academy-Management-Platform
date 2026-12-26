export const REPORT_FIELDS = [
  { section: 'QURAN_READING', name: 'quranReading', label: 'Quran Reading' },
  { section: 'TAJWEED', name: 'tajweed', label: 'Tajweed' },
  { section: 'DUAS_SURAHS', name: 'duasSurahs', label: 'Duas / Surahs' },
  { section: 'BEHAVIOR_FOCUS', name: 'behaviorFocus', label: 'Behavior / Focus' },
  { section: 'TEACHER_COMMENTS', name: 'teacherComments', label: 'Teacher comments' },
] as const;

export const RATING_OPTIONS = [
  { value: 'A', label: 'A: Excellent' },
  { value: 'B', label: 'B: Good' },
  { value: 'C', label: 'C: Needs Improvement' },
  { value: 'D', label: 'D: Requires Attention' },
] as const;

export const ratingLabel = (value: string | null): string =>
  RATING_OPTIONS.find((o) => o.value === value)?.label ?? 'Not rated';
