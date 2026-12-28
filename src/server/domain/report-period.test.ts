import { describe, it, expect } from 'vitest';
import {
  firstDayOfMonth,
  formatLogDate,
  lastDayOfMonth,
  monthKey,
  monthLabel,
  parseMonthInput,
  previousMonth,
} from './report-period';
import { reportFileName } from './report-period';

describe('report period', () => {
  it('finds the first and last day of a month', () => {
    expect(firstDayOfMonth(2026, 11)).toBe('2026-11-01');
    expect(lastDayOfMonth(2026, 11)).toBe('2026-11-30');
    expect(lastDayOfMonth(2026, 12)).toBe('2026-12-31');
    expect(lastDayOfMonth(2028, 2)).toBe('2028-02-29');
    expect(lastDayOfMonth(2026, 2)).toBe('2026-02-28');
  });

  it('labels and keys months', () => {
    expect(monthLabel(2026, 11)).toBe('November 2026');
    expect(monthKey(2026, 3)).toBe('2026-03');
  });

  it('parses YYYY-MM input and rejects anything else', () => {
    expect(parseMonthInput('2026-11')).toEqual({ year: 2026, month: 11 });
    for (const bad of ['2026-13', '2026-00', '2026-1', 'abc', '1999-12', '2101-01', '2026-11-01']) {
      expect(parseMonthInput(bad)).toBeNull();
    }
  });

  it('finds the previous month across a year boundary', () => {
    expect(previousMonth('2026-11-18')).toEqual({ year: 2026, month: 10 });
    expect(previousMonth('2026-01-05')).toEqual({ year: 2025, month: 12 });
  });

  it('formats class log dates', () => {
    expect(formatLogDate('2026-11-18')).toBe('18 Nov 2026');
    expect(formatLogDate('2026-12-05')).toBe('5 Dec 2026');
  });
});

describe('reportFileName', () => {
  it('builds a safe, readable file name', () => {
    expect(reportFileName('Ali Khan', 2026, 11, 1)).toBe('report-ali-khan-2026-11-v1.pdf');
    expect(reportFileName('  Zoë O’Neil!! ', 2026, 3, 12)).toBe('report-zo-o-neil-2026-03-v12.pdf');
    expect(reportFileName('???', 2026, 1, 2)).toBe('report-student-2026-01-v2.pdf');
  });
});
