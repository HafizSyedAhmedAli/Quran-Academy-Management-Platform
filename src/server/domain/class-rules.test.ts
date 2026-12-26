import { describe, it, expect } from 'vitest';
import { ValidationError } from './errors';
import {
  assertAttendanceChangeAllowed,
  assertCanEnd,
  assertCanStart,
  sessionStatusFor,
} from './class-rules';

describe('sessionStatusFor', () => {
  it('closes taught or no-show classes as COMPLETED and the rest as CANCELLED', () => {
    expect(sessionStatusFor('PRESENT')).toBe('COMPLETED');
    expect(sessionStatusFor('STUDENT_ABSENT')).toBe('COMPLETED');
    expect(sessionStatusFor('TEACHER_LEAVE')).toBe('CANCELLED');
    expect(sessionStatusFor('CANCELLED')).toBe('CANCELLED');
    expect(sessionStatusFor('RESCHEDULED')).toBe('CANCELLED');
  });
});

describe('assertCanStart', () => {
  it('allows a scheduled class dated today or earlier', () => {
    expect(() =>
      assertCanStart({ status: 'SCHEDULED', localDate: '2026-11-18', today: '2026-11-18' }),
    ).not.toThrow();
    expect(() =>
      assertCanStart({ status: 'SCHEDULED', localDate: '2026-11-17', today: '2026-11-18' }),
    ).not.toThrow();
  });
  it('rejects a future class and any non-scheduled class', () => {
    expect(() =>
      assertCanStart({ status: 'SCHEDULED', localDate: '2026-11-19', today: '2026-11-18' }),
    ).toThrow(ValidationError);
    for (const status of ['IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const) {
      expect(() =>
        assertCanStart({ status, localDate: '2026-11-18', today: '2026-11-18' }),
      ).toThrow(ValidationError);
    }
  });
});

describe('assertCanEnd', () => {
  const start = new Date('2026-11-18T14:05:00Z');
  it('allows ending an in-progress class after its start', () => {
    expect(() =>
      assertCanEnd({
        status: 'IN_PROGRESS',
        now: new Date('2026-11-18T14:35:00Z'),
        actualStart: start,
      }),
    ).not.toThrow();
  });
  it('rejects other states and an end at or before the start', () => {
    expect(() => assertCanEnd({ status: 'SCHEDULED', now: new Date(), actualStart: null })).toThrow(
      ValidationError,
    );
    expect(() =>
      assertCanEnd({ status: 'COMPLETED', now: new Date(), actualStart: start }),
    ).toThrow(ValidationError);
    expect(() => assertCanEnd({ status: 'IN_PROGRESS', now: start, actualStart: start })).toThrow(
      ValidationError,
    );
    expect(() =>
      assertCanEnd({ status: 'IN_PROGRESS', now: new Date(), actualStart: null }),
    ).toThrow(ValidationError);
  });
});

describe('assertAttendanceChangeAllowed', () => {
  const base = {
    sessionStatus: 'SCHEDULED',
    localDate: '2026-11-18',
    today: '2026-11-18',
    hasLesson: false,
  } as const;

  it('allows leave, cancellation and rescheduling on a scheduled class, even in the future', () => {
    for (const next of ['TEACHER_LEAVE', 'CANCELLED', 'RESCHEDULED'] as const) {
      expect(() =>
        assertAttendanceChangeAllowed({ ...base, localDate: '2026-11-25', next }),
      ).not.toThrow();
    }
  });
  it('rejects PRESENT before the class has been started', () => {
    expect(() => assertAttendanceChangeAllowed({ ...base, next: 'PRESENT' })).toThrow(
      ValidationError,
    );
  });
  it('rejects a student absence for a future class but allows it today', () => {
    expect(() =>
      assertAttendanceChangeAllowed({ ...base, localDate: '2026-11-19', next: 'STUDENT_ABSENT' }),
    ).toThrow(ValidationError);
    expect(() => assertAttendanceChangeAllowed({ ...base, next: 'STUDENT_ABSENT' })).not.toThrow();
  });
  it('rejects changes while the class is in progress', () => {
    expect(() =>
      assertAttendanceChangeAllowed({
        ...base,
        sessionStatus: 'IN_PROGRESS',
        next: 'STUDENT_ABSENT',
      }),
    ).toThrow(ValidationError);
  });
  it('allows corrections on closed classes, including back to PRESENT', () => {
    expect(() =>
      assertAttendanceChangeAllowed({
        ...base,
        sessionStatus: 'COMPLETED',
        next: 'STUDENT_ABSENT',
      }),
    ).not.toThrow();
    expect(() =>
      assertAttendanceChangeAllowed({ ...base, sessionStatus: 'CANCELLED', next: 'PRESENT' }),
    ).not.toThrow();
  });
  it('keeps a student marked present once a lesson record exists', () => {
    expect(() =>
      assertAttendanceChangeAllowed({
        ...base,
        sessionStatus: 'COMPLETED',
        hasLesson: true,
        next: 'TEACHER_LEAVE',
      }),
    ).toThrow(ValidationError);
    expect(() =>
      assertAttendanceChangeAllowed({
        ...base,
        sessionStatus: 'COMPLETED',
        hasLesson: true,
        next: 'PRESENT',
      }),
    ).not.toThrow();
  });
});
