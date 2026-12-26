import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '@/server/db/prisma';
import { ForbiddenError, NotFoundError } from '@/server/domain/errors';
import {
  getSessionDetail,
  listOpenSessions,
  listStudentHistoryForActor,
} from '@/server/classes/class-queries';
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

const NOW = new Date('2026-11-18T16:00:00Z'); // 21:00 in Karachi, 2026-11-18
const MISSING = '00000000-0000-4000-8000-000000000000';

describe('listOpenSessions', () => {
  beforeEach(resetDb);

  it('lists in-progress classes and finished-but-unrecorded classes, and nothing else', async () => {
    const t = await createTeacher();
    const s = await createStudent('Ali');
    const sch = await createSchedule(s.id, { weekday: 3 });
    const pastUnrecorded = await createSession(sch.id, s.id, '2026-11-18'); // ended 20:00 Karachi
    const inProgress = await createSession(sch.id, s.id, '2026-11-11');
    await prisma.classSession.update({
      where: { id: inProgress.id },
      data: { status: 'IN_PROGRESS', actualStart: new Date('2026-11-11T14:00:00Z') },
    });
    const completed = await createSession(sch.id, s.id, '2026-11-04');
    await prisma.classSession.update({
      where: { id: completed.id },
      data: { status: 'COMPLETED' },
    });
    const cancelled = await createSession(sch.id, s.id, '2026-10-28');
    await prisma.classSession.update({
      where: { id: cancelled.id },
      data: { status: 'CANCELLED' },
    });
    await createSession(sch.id, s.id, '2026-11-25'); // upcoming
    await createSession(sch.id, s.id, '2026-10-14'); // older than the 14-day look-back

    const open = await listOpenSessions(teacherActor(t), { now: NOW });
    expect(open.map((o) => o.id).sort()).toEqual([pastUnrecorded.id, inProgress.id].sort());
    expect(open.find((o) => o.id === inProgress.id)?.status).toBe('IN_PROGRESS');
  });

  it('hides deactivated students and is teacher-only', async () => {
    const t = await createTeacher();
    const a = await createParent('a@example.com');
    const s = await createStudent('Ali', [a.parent.id]);
    const sch = await createSchedule(s.id, { weekday: 3 });
    await createSession(sch.id, s.id, '2026-11-18');
    await prisma.student.update({ where: { id: s.id }, data: { isActive: false } });
    expect(await listOpenSessions(teacherActor(t), { now: NOW })).toEqual([]);
    await expect(
      listOpenSessions(parentActor(a.user, a.parent), { now: NOW }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe('getSessionDetail', () => {
  beforeEach(resetDb);

  it('gives the teacher everything, including behavior notes, and forbids parents', async () => {
    const t = await createTeacher();
    const a = await createParent('a@example.com');
    const s = await createStudent('Ali', [a.parent.id]);
    const sch = await createSchedule(s.id, { weekday: 3 });
    const session = await createSession(sch.id, s.id, '2026-11-11');
    await prisma.attendance.create({
      data: { sessionId: session.id, status: 'PRESENT', remarks: 'on time' },
    });
    await prisma.lessonRecord.create({
      data: { sessionId: session.id, sabaqJadeed: 'Fatiha', behaviorFocus: 'Focused' },
    });

    const detail = await getSessionDetail(teacherActor(t), session.id);
    expect(detail.studentName).toBe('Ali');
    expect(detail.attendance).toMatchObject({ status: 'PRESENT', remarks: 'on time' });
    expect(detail.lesson).toMatchObject({ sabaqJadeed: 'Fatiha', behaviorFocus: 'Focused' });

    await expect(
      getSessionDetail(parentActor(a.user, a.parent), session.id),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(getSessionDetail(teacherActor(t), MISSING)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('listStudentHistoryForActor', () => {
  beforeEach(resetDb);

  async function setup() {
    const t = await createTeacher();
    const a = await createParent('a@example.com');
    const b = await createParent('b@example.com');
    const ali = await createStudent('Ali', [a.parent.id]);
    const sara = await createStudent('Sara', [b.parent.id]);
    const sch = await createSchedule(ali.id, { weekday: 3 });
    const done = await createSession(sch.id, ali.id, '2026-11-11');
    await createSession(sch.id, ali.id, '2026-11-18'); // no attendance yet
    await prisma.classSession.update({ where: { id: done.id }, data: { status: 'COMPLETED' } });
    await prisma.attendance.create({
      data: { sessionId: done.id, status: 'PRESENT', remarks: 'internal note' },
    });
    await prisma.lessonRecord.create({
      data: {
        sessionId: done.id,
        sabaqJadeed: 'Fatiha 1-3',
        homeworkRemarks: 'Revise',
        behaviorFocus: 'Distracted',
      },
    });
    return { t, a, b, ali, sara };
  }

  it('shows a parent their own child’s history without teacher-only fields', async () => {
    const { a, ali } = await setup();
    const { student, entries } = await listStudentHistoryForActor(
      parentActor(a.user, a.parent),
      ali.id,
    );
    expect(student.fullName).toBe('Ali');
    expect(entries).toHaveLength(1);
    expect(Object.keys(entries[0]).sort()).toEqual([
      'attendance',
      'id',
      'lesson',
      'localDate',
      'startsAt',
    ]);
    expect(Object.keys(entries[0].lesson!).sort()).toEqual([
      'homeworkRemarks',
      'sabaqJadeed',
      'tajweedDua',
    ]);
    expect(entries[0]).toMatchObject({ attendance: 'PRESENT', localDate: '2026-11-11' });
    const text = JSON.stringify(entries);
    expect(text).not.toContain('Distracted');
    expect(text).not.toContain('internal note');
  });

  it('rejects a parent asking for another family’s child, exactly like a missing student', async () => {
    const { a, sara } = await setup();
    const actor = parentActor(a.user, a.parent);
    await expect(listStudentHistoryForActor(actor, sara.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(listStudentHistoryForActor(actor, MISSING)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('lets the teacher read it too', async () => {
    const { t, ali } = await setup();
    const { entries } = await listStudentHistoryForActor(teacherActor(t), ali.id);
    expect(entries).toHaveLength(1);
  });
});
