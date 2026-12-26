import { ValidationError } from './errors';
import type { LocalDate } from './local-date';

export const ATTENDANCE_STATUSES = [
  'PRESENT',
  'STUDENT_ABSENT',
  'TEACHER_LEAVE',
  'CANCELLED',
  'RESCHEDULED',
] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];
export type SessionStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export function sessionStatusFor(attendance: AttendanceStatus): 'COMPLETED' | 'CANCELLED' {
  return attendance === 'PRESENT' || attendance === 'STUDENT_ABSENT' ? 'COMPLETED' : 'CANCELLED';
}

export function assertCanStart(i: {
  status: SessionStatus;
  localDate: LocalDate;
  today: LocalDate;
}): void {
  if (i.status !== 'SCHEDULED') throw new ValidationError('Only a scheduled class can be started');
  if (i.localDate > i.today) throw new ValidationError('A future class cannot be started yet');
}

export function assertCanEnd(i: {
  status: SessionStatus;
  now: Date;
  actualStart: Date | null;
}): void {
  if (i.status !== 'IN_PROGRESS')
    throw new ValidationError('Only a class in progress can be ended');
  if (i.actualStart === null || i.now.getTime() <= i.actualStart.getTime()) {
    throw new ValidationError('A class cannot end before it starts');
  }
}

export function assertAttendanceChangeAllowed(i: {
  sessionStatus: SessionStatus;
  localDate: LocalDate;
  today: LocalDate;
  hasLesson: boolean;
  next: AttendanceStatus;
}): void {
  if (i.sessionStatus === 'IN_PROGRESS') {
    throw new ValidationError('End the class before changing attendance');
  }
  if (i.sessionStatus === 'SCHEDULED' && i.next === 'PRESENT') {
    throw new ValidationError('Start the class before marking the student present');
  }
  if (i.next === 'STUDENT_ABSENT' && i.localDate > i.today) {
    throw new ValidationError('A future class cannot be marked as a student absence');
  }
  if (i.hasLesson && i.next !== 'PRESENT') {
    throw new ValidationError(
      'This class has a lesson or progress records, so the student must stay marked present',
    );
  }
}
