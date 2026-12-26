export const PROGRESS_CATEGORY_OPTIONS = [
  { value: 'QURAN_READING', label: 'Quran Reading' },
  { value: 'TAJWEED', label: 'Tajweed' },
  { value: 'DUA_SURAH', label: 'Duas / Surahs' },
] as const;

export const PROGRESS_STATUS_OPTIONS = [
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'COMPLETED', label: 'Completed' },
] as const;

export const progressCategoryLabel = (value: string): string =>
  PROGRESS_CATEGORY_OPTIONS.find((o) => o.value === value)?.label ?? value;

export const progressStatusLabel = (value: string): string =>
  PROGRESS_STATUS_OPTIONS.find((o) => o.value === value)?.label ?? value;
