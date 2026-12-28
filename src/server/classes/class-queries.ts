import { prisma } from '@/server/db/prisma';
import type { Actor } from '@/server/domain/access-policy';
import type { AttendanceStatus, SessionStatus } from '@/server/domain/class-rules';
import { NotFoundError } from '@/server/domain/errors';
import {
  addDays,
  fromDbDate,
  localDateOf,
  toDbDate,
  type LocalDate,
} from '@/server/domain/local-date';
import { parseId, requireTeacher } from '@/server/students/shared';
import { getStudentForActor, type StudentView } from '@/server/students/student-queries';
import { APP_TIMEZONE } from '@/shared/config/app';
import type { LessonView } from './class-commands';

const OPEN_LOOKBACK_DAYS = 14;

export type SessionDetail = {
  id: string;
  studentId: string;
  studentName: string;
  localDate: LocalDate;
  startsAt: Date;
  endsAt: Date;
  status: SessionStatus;
  actualStart: Date | null;
  actualEnd: Date | null;
  attendance: { status: AttendanceStatus; remarks: string | null; markedAt: Date } | null;
  lesson: LessonView | null;
  meet: { url: string; provider: 'GOOGLE_MEET' | 'MANUAL' } | null;
};

export type OpenSessionView = {
  id: string;
  studentName: string;
  startsAt: Date;
  status: SessionStatus;
};

// Everything a parent may see. Deliberately has no behavior notes and no attendance remarks.
export type HistoryEntry = {
  id: string;
  localDate: LocalDate;
  startsAt: Date;
  attendance: AttendanceStatus;
  lesson: {
    sabaqJadeed: string | null;
    tajweedDua: string | null;
    homeworkRemarks: string | null;
  } | null;
};

export async function getSessionDetail(actor: Actor, sessionId: string): Promise<SessionDetail> {
  requireTeacher(actor);
  const s = await prisma.classSession.findUnique({
    where: { id: parseId(sessionId) },
    include: {
      attendance: true,
      lesson: true,
      schedule: { select: { student: { select: { fullName: true } } } },
    },
  });
  if (!s) throw new NotFoundError();
  return {
    id: s.id,
    studentId: s.studentId,
    studentName: s.schedule.student.fullName,
    localDate: fromDbDate(s.localDate),
    startsAt: s.startsAt,
    endsAt: s.endsAt,
    status: s.status,
    actualStart: s.actualStart,
    actualEnd: s.actualEnd,
    attendance: s.attendance
      ? {
          status: s.attendance.status,
          remarks: s.attendance.remarks,
          markedAt: s.attendance.markedAt,
        }
      : null,
    lesson: s.lesson
      ? {
          sabaqJadeed: s.lesson.sabaqJadeed,
          tajweedDua: s.lesson.tajweedDua,
          homeworkRemarks: s.lesson.homeworkRemarks,
          behaviorFocus: s.lesson.behaviorFocus,
        }
      : null,
    meet: s.meetUrl && s.meetProvider ? { url: s.meetUrl, provider: s.meetProvider } : null,
  };
}

// Classes that need the teacher: still running, or finished but never recorded.
export async function listOpenSessions(
  actor: Actor,
  opts: { now?: Date } = {},
): Promise<OpenSessionView[]> {
  requireTeacher(actor);
  const now = opts.now ?? new Date();
  const since = addDays(localDateOf(now, APP_TIMEZONE), -OPEN_LOOKBACK_DAYS);

  const rows = await prisma.classSession.findMany({
    where: {
      schedule: { student: { isActive: true } },
      OR: [
        { status: 'IN_PROGRESS' },
        { status: 'SCHEDULED', endsAt: { lt: now }, localDate: { gte: toDbDate(since) } },
      ],
    },
    select: {
      id: true,
      startsAt: true,
      status: true,
      schedule: { select: { student: { select: { fullName: true } } } },
    },
    orderBy: { startsAt: 'asc' },
    take: 100,
  });
  return rows.map((r) => ({
    id: r.id,
    studentName: r.schedule.student.fullName,
    startsAt: r.startsAt,
    status: r.status,
  }));
}

// Access is decided by getStudentForActor: a parent only ever reaches their own children.
export async function listStudentHistoryForActor(
  actor: Actor,
  studentId: string,
): Promise<{ student: StudentView; entries: HistoryEntry[] }> {
  const student = await getStudentForActor(actor, studentId);
  const rows = await prisma.classSession.findMany({
    where: { studentId: student.id, attendance: { isNot: null } },
    select: {
      id: true,
      localDate: true,
      startsAt: true,
      attendance: { select: { status: true } },
      lesson: { select: { sabaqJadeed: true, tajweedDua: true, homeworkRemarks: true } },
    },
    orderBy: { startsAt: 'desc' },
    take: 60,
  });

  const entries: HistoryEntry[] = [];
  for (const r of rows) {
    if (!r.attendance) continue;
    entries.push({
      id: r.id,
      localDate: fromDbDate(r.localDate),
      startsAt: r.startsAt,
      attendance: r.attendance.status,
      lesson: r.lesson,
    });
  }
  return { student, entries };
}
