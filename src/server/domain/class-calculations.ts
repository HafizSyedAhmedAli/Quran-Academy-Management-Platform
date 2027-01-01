import type { AttendanceStatus } from './class-rules';

export function calculateAttendance(statuses: readonly AttendanceStatus[]): {
  present: number;
  eligible: number;
  percentage: number | null;
  fraction: string;
} {
  const present = statuses.filter((s) => s === 'PRESENT').length;
  const absent = statuses.filter((s) => s === 'STUDENT_ABSENT').length;
  const eligible = present + absent; // teacher leave, cancelled and rescheduled are excluded
  return {
    present,
    eligible,
    percentage: eligible === 0 ? null : Math.round((present / eligible) * 10_000) / 100,
    fraction: `${present} / ${eligible}`,
  };
}

export type TeachingSession = {
  attendance: AttendanceStatus;
  actualStart: Date | null;
  actualEnd: Date | null;
  scheduledMinutes: number;
};

export function calculateTeachingTime(sessions: readonly TeachingSession[]): {
  totalMinutes: number;
  actualMinutes: number;
  estimatedMinutes: number;
  actualSessions: number;
  estimatedSessions: number;
  isEstimated: boolean;
} {
  let actualMs = 0;
  let estimatedMinutes = 0;
  let actualSessions = 0;
  let estimatedSessions = 0;

  for (const s of sessions) {
    if (s.attendance !== 'PRESENT') continue;
    if (s.actualStart && s.actualEnd && s.actualEnd.getTime() > s.actualStart.getTime()) {
      actualMs += s.actualEnd.getTime() - s.actualStart.getTime();
      actualSessions += 1;
    } else {
      estimatedMinutes += s.scheduledMinutes;
      estimatedSessions += 1;
    }
  }

  const actualMinutes = Math.round(actualMs / 60_000);
  return {
    totalMinutes: actualMinutes + estimatedMinutes,
    actualMinutes,
    estimatedMinutes,
    actualSessions,
    estimatedSessions,
    isEstimated: estimatedSessions > 0,
  };
}

/**
 * Share of held classes the student attended, as a whole percentage. Leave, cancellations and
 * reschedules are not counted. Null when no class has been held.
 */
export function attendanceRate(statuses: readonly string[]): number | null {
  const present = statuses.filter((s) => s === 'PRESENT').length;
  const held = present + statuses.filter((s) => s === 'STUDENT_ABSENT').length;
  return held === 0 ? null : Math.round((present / held) * 100);
}
