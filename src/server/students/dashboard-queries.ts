import { prisma } from '@/server/db/prisma';
import type { Actor } from '@/server/domain/access-policy';
import { attendanceRate } from '@/server/domain/class-calculations';
import { requireTeacher } from './shared';

// The same window as the class history on the parent's page, so both show the same percentage.
const RECENT_CLASSES = 60;

export type DashboardStudent = {
  id: string;
  fullName: string;
  isActive: boolean;
  attendanceRate: number | null;
  nextClassAt: Date | null;
};

export async function listDashboardStudents(
  actor: Actor,
  opts: { now?: Date } = {},
): Promise<DashboardStudent[]> {
  requireTeacher(actor);
  const now = opts.now ?? new Date();
  const [students, marked, upcoming] = await Promise.all([
    prisma.student.findMany({
      select: { id: true, fullName: true, isActive: true },
      orderBy: { fullName: 'asc' },
    }),
    prisma.classSession.findMany({
      where: { attendance: { isNot: null } },
      select: { studentId: true, attendance: { select: { status: true } } },
      orderBy: { startsAt: 'desc' },
    }),
    // The earliest scheduled class of each student that has not ended yet.
    prisma.classSession.findMany({
      where: { status: 'SCHEDULED', endsAt: { gte: now } },
      select: { studentId: true, startsAt: true },
      orderBy: { startsAt: 'asc' },
      distinct: ['studentId'],
    }),
  ]);

  const statuses = new Map<string, string[]>();
  for (const { studentId, attendance } of marked) {
    const list = statuses.get(studentId) ?? [];
    if (attendance && list.length < RECENT_CLASSES) list.push(attendance.status);
    statuses.set(studentId, list);
  }
  const next = new Map(upcoming.map((s) => [s.studentId, s.startsAt]));

  return students.map((s) => ({
    ...s,
    attendanceRate: attendanceRate(statuses.get(s.id) ?? []),
    // Inactive students have no upcoming classes, as on the schedule page.
    nextClassAt: s.isActive ? (next.get(s.id) ?? null) : null,
  }));
}

// Held classes and attendance for the summary shown above a single class.
export async function getStudentAttendanceSummary(
  actor: Actor,
  studentId: string,
): Promise<{ totalClasses: number; attendanceRate: number | null }> {
  requireTeacher(actor);
  const held = { in: ['PRESENT', 'STUDENT_ABSENT'] as ('PRESENT' | 'STUDENT_ABSENT')[] };
  const [totalClasses, recent] = await Promise.all([
    prisma.attendance.count({ where: { status: held, session: { studentId } } }),
    prisma.classSession.findMany({
      where: { studentId, attendance: { isNot: null } },
      select: { attendance: { select: { status: true } } },
      orderBy: { startsAt: 'desc' },
      take: RECENT_CLASSES,
    }),
  ]);
  return {
    totalClasses,
    attendanceRate: attendanceRate(recent.flatMap((s) => s.attendance?.status ?? [])),
  };
}
