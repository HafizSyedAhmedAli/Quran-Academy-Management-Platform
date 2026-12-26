import { calculateAttendance, calculateTeachingTime } from './class-calculations';
import type { AttendanceStatus, SessionStatus } from './class-rules';
import type { LocalDate } from './local-date';
import {
  describeSummary,
  summarizeProgress,
  type ProgressCategory,
  type SummaryEntry,
} from './progress-rules';

export type FactSession = {
  localDate: LocalDate;
  startsAt: Date;
  endsAt: Date;
  status: SessionStatus;
  actualStart: Date | null;
  actualEnd: Date | null;
  attendance: AttendanceStatus | null;
  lesson: {
    sabaqJadeed: string | null;
    tajweedDua: string | null;
    homeworkRemarks: string | null;
  } | null;
};

export type ClassLogRow = {
  date: LocalDate;
  attendance: AttendanceStatus;
  sabaqJadeed: string | null;
  tajweedDua: string | null;
  homeworkRemarks: string | null;
};

export type ReportFacts = {
  attendance: {
    present: number;
    eligible: number;
    percentage: number | null;
    fraction: string;
    studentAbsent: number;
    teacherLeave: number;
    cancelled: number;
    rescheduled: number;
  };
  teaching: {
    totalMinutes: number;
    actualMinutes: number;
    estimatedMinutes: number;
    estimatedSessions: number;
    isEstimated: boolean;
  };
  classLog: ClassLogRow[];
  progressLines: Record<ProgressCategory, string[]>;
  unrecordedSessions: number;
};

type RecordedSession = FactSession & { attendance: AttendanceStatus };

/** Pure: everything the report states as fact, derived from the month's records. */
export function computeReportFacts(
  sessions: readonly FactSession[],
  progress: readonly SummaryEntry[],
  today: LocalDate,
): ReportFacts {
  const sorted = [...sessions].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const recorded = sorted.filter((s): s is RecordedSession => s.attendance !== null);
  const statuses = recorded.map((s) => s.attendance);
  const count = (status: AttendanceStatus) => statuses.filter((x) => x === status).length;

  const base = calculateAttendance(statuses);
  const time = calculateTeachingTime(
    recorded.map((s) => ({
      attendance: s.attendance,
      actualStart: s.actualStart,
      actualEnd: s.actualEnd,
      scheduledMinutes: Math.round((s.endsAt.getTime() - s.startsAt.getTime()) / 60_000),
    })),
  );

  return {
    attendance: {
      ...base,
      studentAbsent: count('STUDENT_ABSENT'),
      teacherLeave: count('TEACHER_LEAVE'),
      cancelled: count('CANCELLED'),
      rescheduled: count('RESCHEDULED'),
    },
    teaching: {
      totalMinutes: time.totalMinutes,
      actualMinutes: time.actualMinutes,
      estimatedMinutes: time.estimatedMinutes,
      estimatedSessions: time.estimatedSessions,
      isEstimated: time.isEstimated,
    },
    classLog: recorded.map((s) => ({
      date: s.localDate,
      attendance: s.attendance,
      sabaqJadeed: s.attendance === 'PRESENT' ? (s.lesson?.sabaqJadeed ?? null) : null,
      tajweedDua: s.attendance === 'PRESENT' ? (s.lesson?.tajweedDua ?? null) : null,
      homeworkRemarks: s.attendance === 'PRESENT' ? (s.lesson?.homeworkRemarks ?? null) : null,
    })),
    progressLines: describeSummary(summarizeProgress(progress)),
    unrecordedSessions: sorted.filter(
      (s) =>
        s.attendance === null &&
        (s.status === 'SCHEDULED' || s.status === 'IN_PROGRESS') &&
        s.localDate <= today,
    ).length,
  };
}
