import { describe, it, expect } from 'vitest';
import { endSessionSchema, lessonSchema, recordAttendanceSchema } from './class-schemas';

describe('endSessionSchema', () => {
  it('only allows PRESENT or STUDENT_ABSENT and trims remarks', () => {
    expect(endSessionSchema.parse({ attendance: 'PRESENT', remarks: ' on time ' })).toEqual({
      attendance: 'PRESENT',
      remarks: 'on time',
    });
    expect(endSessionSchema.parse({ attendance: 'STUDENT_ABSENT' }).remarks).toBeNull();
    expect(endSessionSchema.safeParse({ attendance: 'TEACHER_LEAVE' }).success).toBe(false);
    expect(endSessionSchema.safeParse({}).success).toBe(false);
  });
});

describe('recordAttendanceSchema', () => {
  it('accepts the five statuses and rejects anything else', () => {
    for (const status of [
      'PRESENT',
      'STUDENT_ABSENT',
      'TEACHER_LEAVE',
      'CANCELLED',
      'RESCHEDULED',
    ]) {
      expect(recordAttendanceSchema.safeParse({ status }).success).toBe(true);
    }
    expect(recordAttendanceSchema.safeParse({ status: 'LATE' }).success).toBe(false);
  });
  it('limits remarks to 500 characters', () => {
    expect(
      recordAttendanceSchema.safeParse({ status: 'PRESENT', remarks: 'x'.repeat(501) }).success,
    ).toBe(false);
  });
});

describe('lessonSchema', () => {
  it('does not require every field and turns blank fields into null', () => {
    expect(lessonSchema.parse({ sabaqJadeed: '  Fatiha 1-3 ', tajweedDua: '   ' })).toEqual({
      sabaqJadeed: 'Fatiha 1-3',
      tajweedDua: null,
      homeworkRemarks: null,
      behaviorFocus: null,
    });
  });
  it('rejects a completely empty lesson', () => {
    expect(lessonSchema.safeParse({}).success).toBe(false);
    expect(lessonSchema.safeParse({ sabaqJadeed: ' ', homeworkRemarks: '' }).success).toBe(false);
  });
  it('rejects over-long text', () => {
    expect(lessonSchema.safeParse({ sabaqJadeed: 'x'.repeat(2001) }).success).toBe(false);
  });
});
