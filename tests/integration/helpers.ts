import { prisma } from '@/server/db/prisma';
import { createLocalReportStorage } from '@/server/integrations/storage/report-storage';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { hashPassword } from '@/server/auth/password';
import type { Actor } from '@/server/domain/access-policy';
import { toDbDate } from '@/server/domain/local-date';

export const PASSWORD = 'Passw0rd!Test';

// Safe: setup.ts has already verified this is the test DB.
export async function resetDb() {
  await prisma.$executeRaw`TRUNCATE "WebhookEvent","ReportDelivery","GoogleConnection","MonthlyReport","ProgressEntry","LessonRecord","Attendance","ClassSession","ClassScheduleException","ClassSchedule","StudentParent","Parent","Student","AuthSession","AuditEvent","User" CASCADE`;
}

export async function createTeacher(email = 'teacher@example.com') {
  return prisma.user.create({
    data: { email, passwordHash: await hashPassword(PASSWORD), role: 'TEACHER' },
  });
}

export async function createParent(email: string) {
  const user = await prisma.user.create({
    data: { email, passwordHash: await hashPassword(PASSWORD), role: 'PARENT' },
  });
  const parent = await prisma.parent.create({ data: { userId: user.id, fullName: email } });
  return { user, parent };
}

export async function createStudent(fullName: string, parentIds: string[] = []) {
  const student = await prisma.student.create({ data: { fullName } });
  for (const parentId of parentIds) {
    await prisma.studentParent.create({ data: { studentId: student.id, parentId } });
  }
  return student;
}

type ScheduleOverrides = Partial<{
  weekday: number;
  startMinute: number;
  durationMinutes: number;
  effectiveFrom: string;
  effectiveTo: string | null;
}>;

// Inserts directly, bypassing the commands (so tests can create schedules that started in the past).
export async function createSchedule(studentId: string, o: ScheduleOverrides = {}) {
  return prisma.classSchedule.create({
    data: {
      studentId,
      weekday: o.weekday ?? 1,
      startMinute: o.startMinute ?? 19 * 60,
      durationMinutes: o.durationMinutes ?? 60,
      effectiveFrom: toDbDate(o.effectiveFrom ?? '2026-11-02'),
      effectiveTo: o.effectiveTo ? toDbDate(o.effectiveTo) : null,
    },
  });
}

export function sessionRow(scheduleId: string, studentId: string, date: string) {
  return {
    scheduleId,
    studentId,
    localDate: toDbDate(date),
    startsAt: new Date(`${date}T14:00:00.000Z`),
    endsAt: new Date(`${date}T15:00:00.000Z`),
  };
}

export const teacherActor = (u: { id: string }): Actor => ({ userId: u.id, role: 'TEACHER' });
export const parentActor = (u: { id: string }, p: { id: string }): Actor => ({
  userId: u.id,
  role: 'PARENT',
  parentId: p.id,
});

export async function createSession(scheduleId: string, studentId: string, date = '2026-11-18') {
  return prisma.classSession.create({ data: sessionRow(scheduleId, studentId, date) });
}

// A completed class the student attended (attendance PRESENT), inserted directly.
export async function presentSession(studentId: string, scheduleId: string, date = '2026-11-18') {
  const session = await createSession(scheduleId, studentId, date);
  await prisma.attendance.create({ data: { sessionId: session.id, status: 'PRESENT' } });
  await prisma.classSession.update({ where: { id: session.id }, data: { status: 'COMPLETED' } });
  return session;
}

// Fake PDF renderer plus a throwaway storage folder, so integration tests never need Chromium.
export async function fakeReportDeps() {
  const storage = createLocalReportStorage(await mkdtemp(path.join(tmpdir(), 'qa-reports-')));
  const rendered: string[] = [];
  return {
    storage,
    rendered,
    renderPdf: async (html: string) => {
      rendered.push(html);
      return Buffer.from(`%PDF-fake ${html.length}`);
    },
  };
}
