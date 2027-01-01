import { describe, it, expect } from 'vitest';
import {
  calculateAttendance,
  calculateTeachingTime,
  type TeachingSession,
  attendanceRate,
} from './class-calculations';

describe('calculateAttendance', () => {
  it('computes rate and fraction from PRESENT and STUDENT_ABSENT only', () => {
    const statuses = [...Array(18).fill('PRESENT'), ...Array(4).fill('STUDENT_ABSENT')];
    expect(calculateAttendance(statuses)).toEqual({
      present: 18,
      eligible: 22,
      percentage: 81.82,
      fraction: '18 / 22',
    });
  });

  it('does not count teacher leave, cancelled or rescheduled classes as absences', () => {
    const result = calculateAttendance(['PRESENT', 'TEACHER_LEAVE', 'CANCELLED', 'RESCHEDULED']);
    expect(result).toEqual({ present: 1, eligible: 1, percentage: 100, fraction: '1 / 1' });
  });

  it('returns a null percentage, not 0%, when nothing is eligible', () => {
    expect(calculateAttendance([])).toEqual({
      present: 0,
      eligible: 0,
      percentage: null,
      fraction: '0 / 0',
    });
    expect(calculateAttendance(['TEACHER_LEAVE']).percentage).toBeNull();
  });
});

describe('calculateTeachingTime', () => {
  const session = (o: Partial<TeachingSession> = {}): TeachingSession => ({
    attendance: 'PRESENT',
    actualStart: new Date('2026-11-18T14:05:00Z'),
    actualEnd: new Date('2026-11-18T14:35:00Z'),
    scheduledMinutes: 30,
    ...o,
  });

  it('sums actual start/end times and reports it as not estimated', () => {
    const r = calculateTeachingTime([
      session(),
      session({ actualEnd: new Date('2026-11-18T14:50:00Z') }),
    ]);
    expect(r).toMatchObject({
      totalMinutes: 75,
      actualMinutes: 75,
      estimatedMinutes: 0,
      isEstimated: false,
    });
  });

  it('falls back to the scheduled length and labels it as an estimate', () => {
    const r = calculateTeachingTime([session({ actualStart: null, actualEnd: null })]);
    expect(r).toMatchObject({
      totalMinutes: 30,
      estimatedMinutes: 30,
      estimatedSessions: 1,
      isEstimated: true,
    });
  });

  it('treats invalid timestamps as unavailable', () => {
    const t = new Date('2026-11-18T14:05:00Z');
    const r = calculateTeachingTime([session({ actualStart: t, actualEnd: t })]);
    expect(r).toMatchObject({ actualSessions: 0, estimatedSessions: 1, isEstimated: true });
  });

  it('counts only PRESENT classes', () => {
    const r = calculateTeachingTime([
      session({ attendance: 'STUDENT_ABSENT' }),
      session({ attendance: 'TEACHER_LEAVE' }),
      session(),
    ]);
    expect(r.totalMinutes).toBe(30);
  });

  it('keeps actual and estimated minutes separate in a mixed month', () => {
    const r = calculateTeachingTime([
      session(),
      session({ actualStart: null, actualEnd: null, scheduledMinutes: 45 }),
    ]);
    expect(r).toMatchObject({
      actualMinutes: 30,
      estimatedMinutes: 45,
      totalMinutes: 75,
      isEstimated: true,
    });
  });

  it('reproduces the plan example: 18 classes of 30 minutes = 540 minutes', () => {
    const r = calculateTeachingTime(Array.from({ length: 18 }, () => session()));
    expect(r.totalMinutes).toBe(540);
  });
});

describe('attendanceRate', () => {
  it('counts only held classes', () => {
    expect(attendanceRate(['PRESENT', 'PRESENT', 'STUDENT_ABSENT', 'TEACHER_LEAVE'])).toBe(67);
  });

  it('is null when no class has been held', () => {
    expect(attendanceRate([])).toBeNull();
    expect(attendanceRate(['CANCELLED'])).toBeNull();
  });
});
