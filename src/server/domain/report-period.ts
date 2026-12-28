import { addDays, type LocalDate } from './local-date';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

export const firstDayOfMonth = (year: number, month: number): LocalDate =>
  `${pad(year, 4)}-${pad(month)}-01`;

export function lastDayOfMonth(year: number, month: number): LocalDate {
  const next = month === 12 ? firstDayOfMonth(year + 1, 1) : firstDayOfMonth(year, month + 1);
  return addDays(next, -1);
}

export const monthLabel = (year: number, month: number): string =>
  `${MONTHS[month - 1] ?? ''} ${year}`;
export const monthKey = (year: number, month: number): string => `${pad(year, 4)}-${pad(month)}`;

export function parseMonthInput(value: string): { year: number; month: number } | null {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  return year >= 2000 && year <= 2100 ? { year, month } : null;
}

export function previousMonth(today: LocalDate): { year: number; month: number } {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

export function formatLogDate(date: LocalDate): string {
  const day = Number(date.slice(8, 10));
  const month = Number(date.slice(5, 7));
  return `${day} ${(MONTHS[month - 1] ?? '').slice(0, 3)} ${date.slice(0, 4)}`;
}

export function reportFileName(
  studentName: string,
  year: number,
  month: number,
  version: number,
): string {
  const slug =
    studentName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'student';
  return `report-${slug}-${year}-${String(month).padStart(2, '0')}-v${version}.pdf`;
}
