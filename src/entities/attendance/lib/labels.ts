export const ATTENDANCE_OPTIONS = [
  { value: 'PRESENT', label: 'Present' },
  { value: 'STUDENT_ABSENT', label: 'Student absent' },
  { value: 'TEACHER_LEAVE', label: 'Teacher leave' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'RESCHEDULED', label: 'Rescheduled' },
] as const;

export const attendanceLabel = (value: string): string =>
  ATTENDANCE_OPTIONS.find((o) => o.value === value)?.label ?? value;
