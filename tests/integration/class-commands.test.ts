import { describe, it, expect, beforeEach } from 'vitest';
import { ZodError } from 'zod';
import { prisma } from '@/server/db/prisma';
import { ForbiddenError, NotFoundError, ValidationError } from '@/server/domain/errors';
import {
  endSession,
  recordAttendance,
  saveLessonRecord,
  startSession,
} from '@/server/classes/class-commands';
import {
  resetDb,
  createTeacher,
  createParent,
  createStudent,
  createSchedule,
  createSession,
  teacherActor,
  parentActor,
} from './helpers';

const START = new Date('2026-11-18T14:05:00Z'); // 19:05 in Karachi, 2026-11-18
const END = new Date('2026-11-18T14:35:00Z');
const at = (now: Date) => ({ now });
const countAudit = (action: string) => prisma.auditEvent.count({ where: { action } });
const MISSING = '00000000-0000-4000-8000-000000000000';

async function setup(date = '2026-11-18') {
  const t = await createTeacher();
  const s = await createStudent('Ali');
  const sch = await createSchedule(s.id, { weekday: 3, effectiveFrom: '2026-11-02' });
  const session = await createSession(sch.id, s.id, date);
  return { t, s, sch, session, actor: teacherActor(t) };
}

async function sessionRow(id: string) {
  return prisma.classSession.findUniqueOrThrow({ where: { id } });
}

describe('startSession', () => {
  beforeEach(resetDb);

  it('moves a scheduled class to in progress, records the start and never marks anyone present', async () => {
    const { actor, session } = await setup();
    const view = await startSession(actor, session.id, at(START));
    expect(view.status).toBe('IN_PROGRESS');
    expect(view.actualStart).toEqual(START);
    const row = await sessionRow(session.id);
    expect(row.status).toBe('IN_PROGRESS');
    expect(row.actualStart).toEqual(START);
    expect(await prisma.attendance.count()).toBe(0);
    expect(await countAudit('class.started')).toBe(1);
  });

  it('cannot start twice or start a future class', async () => {
    const { actor, session, s, sch } = await setup();
    await startSession(actor, session.id, at(START));
    await expect(startSession(actor, session.id, at(START))).rejects.toBeInstanceOf(
      ValidationError,
    );

    const future = await createSession(sch.id, s.id, '2026-11-25');
    await expect(startSession(actor, future.id, at(START))).rejects.toBeInstanceOf(ValidationError);
    expect((await sessionRow(future.id)).status).toBe('SCHEDULED');
  });

  it('forbids parents and rejects unknown or malformed ids', async () => {
    const { actor, session } = await setup();
    const p = await createParent('a@example.com');
    await expect(
      startSession(parentActor(p.user, p.parent), session.id, at(START)),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect((await sessionRow(session.id)).status).toBe('SCHEDULED');
    await expect(startSession(actor, MISSING, at(START))).rejects.toBeInstanceOf(NotFoundError);
    await expect(startSession(actor, 'nope', at(START))).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('endSession', () => {
  beforeEach(resetDb);

  it('completes the class and records the end time plus the teacher’s explicit attendance', async () => {
    const { actor, session } = await setup();
    await startSession(actor, session.id, at(START));
    const view = await endSession(
      actor,
      session.id,
      { attendance: 'PRESENT', remarks: ' on time ' },
      at(END),
    );
    expect(view).toMatchObject({ status: 'COMPLETED' });
    expect(view.actualEnd).toEqual(END);

    const row = await sessionRow(session.id);
    expect(row).toMatchObject({ status: 'COMPLETED' });
    expect(row.actualStart).toEqual(START);
    expect(row.actualEnd).toEqual(END);
    const attendance = await prisma.attendance.findUniqueOrThrow({
      where: { sessionId: session.id },
    });
    expect(attendance).toMatchObject({ status: 'PRESENT', remarks: 'on time' });
    expect(attendance.markedAt).toEqual(END);
    expect(await countAudit('class.ended')).toBe(1);
  });

  it('can end a class as a student absence', async () => {
    const { actor, session } = await setup();
    await startSession(actor, session.id, at(START));
    await endSession(actor, session.id, { attendance: 'STUDENT_ABSENT' }, at(END));
    expect(
      (await prisma.attendance.findUniqueOrThrow({ where: { sessionId: session.id } })).status,
    ).toBe('STUDENT_ABSENT');
    expect((await sessionRow(session.id)).status).toBe('COMPLETED');
  });

  it('rejects a class that is not in progress, a second end, an invalid choice and a zero-length class', async () => {
    const { actor, session } = await setup();
    await expect(
      endSession(actor, session.id, { attendance: 'PRESENT' }, at(END)),
    ).rejects.toBeInstanceOf(ValidationError);

    await startSession(actor, session.id, at(START));
    await expect(
      endSession(actor, session.id, { attendance: 'TEACHER_LEAVE' }, at(END)),
    ).rejects.toBeInstanceOf(ZodError);
    await expect(
      endSession(actor, session.id, { attendance: 'PRESENT' }, at(START)),
    ).rejects.toBeInstanceOf(ValidationError);

    await endSession(actor, session.id, { attendance: 'PRESENT' }, at(END));
    await expect(
      endSession(actor, session.id, { attendance: 'PRESENT' }, at(END)),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(await prisma.attendance.count()).toBe(1);
  });

  it('forbids parents', async () => {
    const { actor, session } = await setup();
    await startSession(actor, session.id, at(START));
    const p = await createParent('a@example.com');
    await expect(
      endSession(parentActor(p.user, p.parent), session.id, { attendance: 'PRESENT' }, at(END)),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect((await sessionRow(session.id)).status).toBe('IN_PROGRESS');
  });
});

describe('recordAttendance', () => {
  beforeEach(resetDb);

  it.each([
    ['TEACHER_LEAVE', 'CANCELLED'],
    ['CANCELLED', 'CANCELLED'],
    ['RESCHEDULED', 'CANCELLED'],
  ] as const)(
    'records %s on a future scheduled class and closes it as %s',
    async (status, expectedSession) => {
      const { actor, session } = await setup('2026-11-25');
      await recordAttendance(actor, session.id, { status, remarks: 'planned' }, at(START));
      expect((await sessionRow(session.id)).status).toBe(expectedSession);
      expect(
        await prisma.attendance.findUniqueOrThrow({ where: { sessionId: session.id } }),
      ).toMatchObject({ status, remarks: 'planned' });
      expect(await countAudit('attendance.recorded')).toBe(1);
    },
  );

  it('records a student absence for today’s class but not for a future one', async () => {
    const { actor, session, s, sch } = await setup();
    await recordAttendance(actor, session.id, { status: 'STUDENT_ABSENT' }, at(START));
    expect((await sessionRow(session.id)).status).toBe('COMPLETED');

    const future = await createSession(sch.id, s.id, '2026-11-25');
    await expect(
      recordAttendance(actor, future.id, { status: 'STUDENT_ABSENT' }, at(START)),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(await prisma.attendance.count()).toBe(1);
  });

  it('cannot mark PRESENT before the class started, or change attendance while it is in progress', async () => {
    const { actor, session } = await setup();
    await expect(
      recordAttendance(actor, session.id, { status: 'PRESENT' }, at(START)),
    ).rejects.toBeInstanceOf(ValidationError);
    await startSession(actor, session.id, at(START));
    await expect(
      recordAttendance(actor, session.id, { status: 'STUDENT_ABSENT' }, at(START)),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(await prisma.attendance.count()).toBe(0);
  });

  it('corrects attendance on the same row and audits the old and new status', async () => {
    const { actor, session } = await setup();
    await startSession(actor, session.id, at(START));
    await endSession(actor, session.id, { attendance: 'PRESENT' }, at(END));

    const later = new Date('2026-11-19T08:00:00Z');
    await recordAttendance(
      actor,
      session.id,
      { status: 'STUDENT_ABSENT', remarks: 'joined late, no teaching' },
      at(later),
    );

    expect(await prisma.attendance.count()).toBe(1);
    const row = await prisma.attendance.findUniqueOrThrow({ where: { sessionId: session.id } });
    expect(row).toMatchObject({ status: 'STUDENT_ABSENT', remarks: 'joined late, no teaching' });
    expect(row.markedAt).toEqual(later);
    const event = await prisma.auditEvent.findFirstOrThrow({
      where: { action: 'attendance.corrected' },
    });
    expect(event.metadata).toEqual({ from: 'PRESENT', to: 'STUDENT_ABSENT' });
    expect(event.entityId).toBe(session.id);
  });

  it('can correct a cancelled class to PRESENT, which completes it', async () => {
    const { actor, session } = await setup();
    await recordAttendance(actor, session.id, { status: 'TEACHER_LEAVE' }, at(START));
    await recordAttendance(actor, session.id, { status: 'PRESENT' }, at(START));
    expect((await sessionRow(session.id)).status).toBe('COMPLETED');
  });

  it('refuses to move away from PRESENT once a lesson record exists', async () => {
    const { actor, session } = await setup();
    await startSession(actor, session.id, at(START));
    await endSession(actor, session.id, { attendance: 'PRESENT' }, at(END));
    await saveLessonRecord(actor, session.id, { sabaqJadeed: 'Fatiha' });
    await expect(
      recordAttendance(actor, session.id, { status: 'TEACHER_LEAVE' }, at(END)),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(
      (await prisma.attendance.findUniqueOrThrow({ where: { sessionId: session.id } })).status,
    ).toBe('PRESENT');
  });

  it('writes nothing and audits nothing when nothing changed', async () => {
    const { actor, session } = await setup('2026-11-25');
    await recordAttendance(actor, session.id, { status: 'TEACHER_LEAVE' }, at(START));
    await recordAttendance(actor, session.id, { status: 'TEACHER_LEAVE' }, at(END));
    expect(await prisma.auditEvent.count({ where: { entityId: session.id } })).toBe(1);
  });

  it('forbids parents', async () => {
    const { session } = await setup('2026-11-25');
    const p = await createParent('a@example.com');
    await expect(
      recordAttendance(
        parentActor(p.user, p.parent),
        session.id,
        { status: 'TEACHER_LEAVE' },
        at(START),
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(await prisma.attendance.count()).toBe(0);
  });
});

describe('saveLessonRecord', () => {
  beforeEach(resetDb);

  async function presentClass() {
    const ctx = await setup();
    await startSession(ctx.actor, ctx.session.id, at(START));
    await endSession(ctx.actor, ctx.session.id, { attendance: 'PRESENT' }, at(END));
    return ctx;
  }

  it('saves a lesson with only some fields, trimming and nulling blanks', async () => {
    const { actor, session } = await presentClass();
    const lesson = await saveLessonRecord(actor, session.id, {
      sabaqJadeed: ' Surah Al-Fatiha 1-3 ',
      homeworkRemarks: 'Revise 1-3',
      tajweedDua: '  ',
    });
    expect(lesson).toEqual({
      sabaqJadeed: 'Surah Al-Fatiha 1-3',
      tajweedDua: null,
      homeworkRemarks: 'Revise 1-3',
      behaviorFocus: null,
    });
    expect(await countAudit('lesson.saved')).toBe(1);
  });

  it('edits the same record, audits it, and ignores an unchanged save', async () => {
    const { actor, session } = await presentClass();
    await saveLessonRecord(actor, session.id, { sabaqJadeed: 'Fatiha 1-3' });
    await saveLessonRecord(actor, session.id, { sabaqJadeed: 'Fatiha 1-3' });
    expect(await prisma.auditEvent.count({ where: { action: { startsWith: 'lesson.' } } })).toBe(1);

    await saveLessonRecord(actor, session.id, {
      sabaqJadeed: 'Fatiha 1-7',
      behaviorFocus: 'Focused',
    });
    expect(await prisma.lessonRecord.count()).toBe(1);
    expect(await countAudit('lesson.updated')).toBe(1);
    expect(
      (await prisma.lessonRecord.findUniqueOrThrow({ where: { sessionId: session.id } }))
        .sabaqJadeed,
    ).toBe('Fatiha 1-7');
  });

  it('only allows a lesson for a class the student attended', async () => {
    const { actor, session, s, sch } = await setup();
    await expect(saveLessonRecord(actor, session.id, { sabaqJadeed: 'x' })).rejects.toBeInstanceOf(
      ValidationError,
    );

    await recordAttendance(actor, session.id, { status: 'STUDENT_ABSENT' }, at(START));
    await expect(saveLessonRecord(actor, session.id, { sabaqJadeed: 'x' })).rejects.toBeInstanceOf(
      ValidationError,
    );

    const leave = await createSession(sch.id, s.id, '2026-11-25');
    await recordAttendance(actor, leave.id, { status: 'TEACHER_LEAVE' }, at(START));
    await expect(saveLessonRecord(actor, leave.id, { sabaqJadeed: 'x' })).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(await prisma.lessonRecord.count()).toBe(0);
  });

  it('rejects an empty or over-long lesson and forbids parents', async () => {
    const { actor, session } = await presentClass();
    await expect(saveLessonRecord(actor, session.id, {})).rejects.toBeInstanceOf(ZodError);
    await expect(
      saveLessonRecord(actor, session.id, { sabaqJadeed: 'x'.repeat(2001) }),
    ).rejects.toBeInstanceOf(ZodError);
    const p = await createParent('a@example.com');
    await expect(
      saveLessonRecord(parentActor(p.user, p.parent), session.id, { sabaqJadeed: 'x' }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(await prisma.lessonRecord.count()).toBe(0);
  });
});
