import { z } from 'zod';
import { ATTENDANCE_STATUSES } from './class-rules';
import type { ReportFacts } from './report-facts';
import { monthLabel } from './report-period';
import { OVERALL_RATINGS, type OverallRating } from './report-rules';

const int = z.number().int();
const text = z.string().nullable();

export const reportSnapshotSchema = z.object({
  schemaVersion: z.literal(1),
  version: int.min(1),
  student: z.object({
    id: z.string(),
    fullName: z.string(),
    classLevel: z.string().nullable().optional(), // snapshots frozen earlier don't have it
  }),
  academyName: z.string(),
  teacherName: z.string(),
  period: z.object({ year: int, month: int, label: z.string() }),
  attendance: z.object({
    present: int,
    eligible: int,
    percentage: z.number().nullable(),
    fraction: z.string(),
    studentAbsent: int,
    teacherLeave: int,
    cancelled: int,
    rescheduled: int,
  }),
  teaching: z.object({
    totalMinutes: int,
    actualMinutes: int,
    estimatedMinutes: int,
    estimatedSessions: int,
    isEstimated: z.boolean(),
  }),
  classLog: z.array(
    z.object({
      date: z.string(),
      attendance: z.enum(ATTENDANCE_STATUSES),
      sabaqJadeed: text,
      tajweedDua: text,
      homeworkRemarks: text,
    }),
  ),
  progressFacts: z.object({
    QURAN_READING: z.array(z.string()),
    TAJWEED: z.array(z.string()),
    DUA_SURAH: z.array(z.string()),
  }),
  review: z.object({
    quranReading: text,
    tajweed: text,
    duasSurahs: text,
    behaviorFocus: text,
    teacherComments: text,
    overallRating: z.enum(OVERALL_RATINGS),
  }),
  finalizedAt: z.string(),
});

export type ReportSnapshot = z.infer<typeof reportSnapshotSchema>;

/** Pure: everything the finalized report (and its PDF) is built from. Plain JSON only. */
export function buildReportSnapshot(i: {
  student: { id: string; fullName: string; classLevel?: string | null };
  academyName: string;
  teacherName: string;
  year: number;
  month: number;
  version: number;
  facts: ReportFacts;
  review: {
    quranReading: string | null;
    tajweed: string | null;
    duasSurahs: string | null;
    behaviorFocus: string | null;
    teacherComments: string | null;
    overallRating: OverallRating;
  };
  finalizedAt: Date;
}): ReportSnapshot {
  return reportSnapshotSchema.parse({
    schemaVersion: 1,
    version: i.version,
    student: i.student,
    academyName: i.academyName,
    teacherName: i.teacherName,
    period: { year: i.year, month: i.month, label: monthLabel(i.year, i.month) },
    attendance: i.facts.attendance,
    teaching: i.facts.teaching,
    classLog: i.facts.classLog,
    progressFacts: i.facts.progressLines,
    review: i.review,
    finalizedAt: i.finalizedAt.toISOString(),
  });
}
