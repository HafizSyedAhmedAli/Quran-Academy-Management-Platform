import { describe, it, expect } from 'vitest';
import type { SummaryEntry } from './progress-rules';
import { computeReportFacts, type FactSession } from './report-facts';

const session = (date: string, o: Partial<FactSession> = {}): FactSession => ({
  localDate: date,
  startsAt: new Date(`${date}T14:00:00Z`),
  endsAt: new Date(`${date}T14:30:00Z`),
  status: 'COMPLETED',
  actualStart: null,
  actualEnd: null,
  attendance: 'PRESENT',
  lesson: null,
  ...o,
});

const TODAY = '2026-12-05';

describe('computeReportFacts', () => {
  it('counts only PRESENT and STUDENT_ABSENT as eligible and lists the rest separately', () => {
    const f = computeReportFacts(
      [
        session('2026-11-04'),
        session('2026-11-11'),
        session('2026-11-18'),
        session('2026-11-25', { attendance: 'STUDENT_ABSENT' }),
        session('2026-11-26', { attendance: 'TEACHER_LEAVE', status: 'CANCELLED' }),
        session('2026-11-27', { attendance: 'CANCELLED', status: 'CANCELLED' }),
        session('2026-11-28', { attendance: 'RESCHEDULED', status: 'CANCELLED' }),
      ],
      [],
      TODAY,
    );
    expect(f.attendance).toEqual({
      present: 3,
      eligible: 4,
      percentage: 75,
      fraction: '3 / 4',
      studentAbsent: 1,
      teacherLeave: 1,
      cancelled: 1,
      rescheduled: 1,
    });
  });

  it('does not treat a month with no classes as 0% attendance', () => {
    const f = computeReportFacts([], [], TODAY);
    expect(f.attendance).toMatchObject({ eligible: 0, percentage: null, fraction: '0 / 0' });
    expect(f.classLog).toEqual([]);
  });

  it('uses actual times where available and labels estimates', () => {
    const f = computeReportFacts(
      [
        session('2026-11-04', {
          actualStart: new Date('2026-11-04T14:05:00Z'),
          actualEnd: new Date('2026-11-04T14:35:00Z'),
        }),
        session('2026-11-11'), // no actual times: falls back to the scheduled 30 minutes
      ],
      [],
      TODAY,
    );
    expect(f.teaching).toEqual({
      totalMinutes: 60,
      actualMinutes: 30,
      estimatedMinutes: 30,
      estimatedSessions: 1,
      isEstimated: true,
    });
  });

  it('builds the class log in date order, with lesson text only for attended classes', () => {
    const lesson = { sabaqJadeed: 'Fatiha', tajweedDua: null, homeworkRemarks: 'Revise' };
    const f = computeReportFacts(
      [
        session('2026-11-18', { attendance: 'STUDENT_ABSENT', lesson }),
        session('2026-11-04', { lesson }),
        session('2026-11-25', { attendance: null, status: 'SCHEDULED' }),
      ],
      [],
      TODAY,
    );
    expect(f.classLog).toEqual([
      {
        date: '2026-11-04',
        attendance: 'PRESENT',
        sabaqJadeed: 'Fatiha',
        tajweedDua: null,
        homeworkRemarks: 'Revise',
      },
      {
        date: '2026-11-18',
        attendance: 'STUDENT_ABSENT',
        sabaqJadeed: null,
        tajweedDua: null,
        homeworkRemarks: null,
      },
    ]);
  });

  it('counts past classes without attendance, but not future ones', () => {
    const f = computeReportFacts(
      [
        session('2026-12-01', { attendance: null, status: 'SCHEDULED' }),
        session('2026-12-02', { attendance: null, status: 'IN_PROGRESS' }),
        session('2026-12-20', { attendance: null, status: 'SCHEDULED' }),
        session('2026-11-04'),
      ],
      [],
      TODAY,
    );
    expect(f.unrecordedSessions).toBe(2);
  });

  it('turns the month’s progress entries into factual lines', () => {
    const entry: SummaryEntry = {
      category: 'QURAN_READING',
      surahNumber: 1,
      ayahFrom: 1,
      ayahTo: 7,
      topic: null,
      status: 'COMPLETED',
      recordedAt: new Date('2026-11-04T14:00:00Z'),
    };
    const f = computeReportFacts([], [entry], TODAY);
    expect(f.progressLines.QURAN_READING).toEqual(['Al-Fatihah ayat 1-7: completed']);
    expect(f.progressLines.TAJWEED).toEqual([]);
  });
});
