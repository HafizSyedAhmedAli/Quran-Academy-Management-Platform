import { prisma } from '@/server/db/prisma';
import type { DbClient } from '@/server/db/client-type';
import type { Actor } from '@/server/domain/access-policy';
import {
  assertAttendanceChangeAllowed,
  assertCanEnd,
  assertCanStart,
  sessionStatusFor,
  type SessionStatus,
} from '@/server/domain/class-rules';
import {
  endSessionSchema,
  lessonSchema,
  recordAttendanceSchema,
} from '@/server/domain/class-schemas';
import { ConflictError, NotFoundError, ValidationError } from '@/server/domain/errors';
import { fromDbDate } from '@/server/domain/local-date';
import { todayOf, type Clock } from '@/server/schedules/shared';
import { parseId, requireTeacher } from '@/server/students/shared';

export type ClassStateView = {
  id: string;
  status: SessionStatus;
  actualStart: Date | null;
  actualEnd: Date | null;
};

export type LessonView = {
  sabaqJadeed: string | null;
  tajweedDua: string | null;
  homeworkRemarks: string | null;
  behaviorFocus: string | null;
};

const audit = (
  actor: Actor,
  action: string,
  entityId: string,
  metadata?: Record<string, string>,
) => ({
  actorId: actor.userId,
  action,
  entity: 'ClassSession',
  entityId,
  ...(metadata ? { metadata } : {}),
});

async function loadSession(db: DbClient, id: string) {
  const session = await db.classSession.findUnique({
    where: { id },
    include: {
      attendance: true,
      lesson: true,
      _count: { select: { progressEntries: true } },
    },
  });
  if (!session) throw new NotFoundError();
  return session;
}

const changedElsewhere = () =>
  new ConflictError('This class was changed by someone else. Reload and try again.');

export async function startSession(
  actor: Actor,
  sessionId: string,
  clock: Clock = {},
): Promise<ClassStateView> {
  requireTeacher(actor);
  const id = parseId(sessionId);
  const now = clock.now ?? new Date();
  const today = todayOf(clock);

  return prisma.$transaction(async (tx) => {
    const s = await loadSession(tx, id);
    assertCanStart({ status: s.status, localDate: fromDbDate(s.localDate), today });

    const { count } = await tx.classSession.updateMany({
      where: { id, status: 'SCHEDULED' },
      data: { status: 'IN_PROGRESS', actualStart: now },
    });
    if (count === 0) throw changedElsewhere();
    await tx.auditEvent.create({ data: audit(actor, 'class.started', id) });
    return { id, status: 'IN_PROGRESS', actualStart: now, actualEnd: null };
  });
}

export async function endSession(
  actor: Actor,
  sessionId: string,
  input: unknown,
  clock: Clock = {},
): Promise<ClassStateView> {
  requireTeacher(actor);
  const id = parseId(sessionId);
  const data = endSessionSchema.parse(input);
  const now = clock.now ?? new Date();

  return prisma.$transaction(async (tx) => {
    const s = await loadSession(tx, id);
    assertCanEnd({ status: s.status, now, actualStart: s.actualStart });

    const { count } = await tx.classSession.updateMany({
      where: { id, status: 'IN_PROGRESS' },
      data: { status: 'COMPLETED', actualEnd: now },
    });
    if (count === 0) throw changedElsewhere();
    await tx.attendance.upsert({
      where: { sessionId: id },
      create: { sessionId: id, status: data.attendance, remarks: data.remarks, markedAt: now },
      update: { status: data.attendance, remarks: data.remarks, markedAt: now },
    });
    await tx.auditEvent.create({
      data: audit(actor, 'class.ended', id, { attendance: data.attendance }),
    });
    return { id, status: 'COMPLETED', actualStart: s.actualStart, actualEnd: now };
  });
}

export async function recordAttendance(
  actor: Actor,
  sessionId: string,
  input: unknown,
  clock: Clock = {},
): Promise<ClassStateView> {
  requireTeacher(actor);
  const id = parseId(sessionId);
  const data = recordAttendanceSchema.parse(input);
  const now = clock.now ?? new Date();
  const today = todayOf(clock);

  return prisma.$transaction(async (tx) => {
    const s = await loadSession(tx, id);
    assertAttendanceChangeAllowed({
      sessionStatus: s.status,
      localDate: fromDbDate(s.localDate),
      today,
      hasLesson: s.lesson !== null || s._count.progressEntries > 0,
      next: data.status,
    });

    const previous = s.attendance;
    if (previous && previous.status === data.status && previous.remarks === data.remarks) {
      return { id, status: s.status, actualStart: s.actualStart, actualEnd: s.actualEnd };
    }

    const status = sessionStatusFor(data.status);
    await tx.classSession.update({ where: { id }, data: { status } });
    await tx.attendance.upsert({
      where: { sessionId: id },
      create: { sessionId: id, status: data.status, remarks: data.remarks, markedAt: now },
      update: { status: data.status, remarks: data.remarks, markedAt: now },
    });
    await tx.auditEvent.create({
      data: previous
        ? audit(actor, 'attendance.corrected', id, { from: previous.status, to: data.status })
        : audit(actor, 'attendance.recorded', id, { status: data.status }),
    });
    return { id, status, actualStart: s.actualStart, actualEnd: s.actualEnd };
  });
}

export async function saveLessonRecord(
  actor: Actor,
  sessionId: string,
  input: unknown,
): Promise<LessonView> {
  requireTeacher(actor);
  const id = parseId(sessionId);
  const data = lessonSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const s = await loadSession(tx, id);
    if (s.attendance?.status !== 'PRESENT') {
      throw new ValidationError('A lesson can only be recorded for a class the student attended');
    }

    const existing = s.lesson;
    if (
      existing &&
      existing.sabaqJadeed === data.sabaqJadeed &&
      existing.tajweedDua === data.tajweedDua &&
      existing.homeworkRemarks === data.homeworkRemarks &&
      existing.behaviorFocus === data.behaviorFocus
    ) {
      return data;
    }

    await tx.lessonRecord.upsert({
      where: { sessionId: id },
      create: { sessionId: id, ...data },
      update: { ...data },
    });
    await tx.auditEvent.create({
      data: audit(actor, existing ? 'lesson.updated' : 'lesson.saved', id),
    });
    return data;
  });
}
