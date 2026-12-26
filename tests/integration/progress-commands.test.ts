import { describe, it, expect, beforeEach } from 'vitest';
import { ZodError } from 'zod';
import { prisma } from '@/server/db/prisma';
import { recordAttendance } from '@/server/classes/class-commands';
import { ForbiddenError, NotFoundError, ValidationError } from '@/server/domain/errors';
import {
  addProgressEntry,
  deleteProgressEntry,
  updateProgressEntry,
} from '@/server/progress/progress-commands';
import {
  resetDb,
  createTeacher,
  createParent,
  createStudent,
  createSchedule,
  createSession,
  presentSession,
  teacherActor,
  parentActor,
} from './helpers';

const MISSING = '00000000-0000-4000-8000-000000000000';
const fatiha = {
  category: 'QURAN_READING',
  surahNumber: 1,
  ayahFrom: 1,
  ayahTo: 7,
  status: 'IN_PROGRESS',
};
const countAudit = (action: string) => prisma.auditEvent.count({ where: { action } });

async function setup() {
  const t = await createTeacher();
  const s = await createStudent('Ali');
  const sch = await createSchedule(s.id, { weekday: 3, effectiveFrom: '2026-11-02' });
  const session = await presentSession(s.id, sch.id);
  return { t, s, sch, session, actor: teacherActor(t) };
}

describe('addProgressEntry', () => {
  beforeEach(resetDb);

  it('records an entry for the class’s student and audits it', async () => {
    const { actor, session, s } = await setup();
    const view = await addProgressEntry(actor, session.id, { ...fatiha, note: ' good ' });
    expect(view).toMatchObject({
      sessionId: session.id,
      category: 'QURAN_READING',
      reference: 'Al-Fatihah ayat 1-7',
      status: 'IN_PROGRESS',
      note: 'good',
    });
    expect(
      (await prisma.progressEntry.findUniqueOrThrow({ where: { id: view.id } })).studentId,
    ).toBe(s.id);
    expect(await countAudit('progress.added')).toBe(1);
  });

  it('records tajweed and dua entries', async () => {
    const { actor, session } = await setup();
    const tajweed = await addProgressEntry(actor, session.id, {
      category: 'TAJWEED',
      topic: ' Ikhfa ',
      status: 'COMPLETED',
    });
    expect(tajweed.reference).toBe('Ikhfa');
    const dua = await addProgressEntry(actor, session.id, {
      category: 'DUA_SURAH',
      topic: 'Dua before eating',
      status: 'IN_PROGRESS',
    });
    expect(dua.category).toBe('DUA_SURAH');
    expect(await prisma.progressEntry.count()).toBe(2);
  });

  it('only allows progress for a class the student attended', async () => {
    const { actor, s, sch } = await setup();
    const noAttendance = await createSession(sch.id, s.id, '2026-11-25');
    await expect(addProgressEntry(actor, noAttendance.id, fatiha)).rejects.toBeInstanceOf(
      ValidationError,
    );

    const absent = await createSession(sch.id, s.id, '2026-12-02');
    await prisma.attendance.create({ data: { sessionId: absent.id, status: 'STUDENT_ABSENT' } });
    await expect(addProgressEntry(actor, absent.id, fatiha)).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(await prisma.progressEntry.count()).toBe(0);
  });

  it('rejects invalid input, forbids parents and rejects unknown classes', async () => {
    const { actor, session } = await setup();
    await expect(
      addProgressEntry(actor, session.id, { ...fatiha, ayahTo: 8 }),
    ).rejects.toBeInstanceOf(ZodError);
    await expect(
      addProgressEntry(actor, session.id, {
        category: 'TAJWEED',
        surahNumber: 1,
        ayahFrom: 1,
        ayahTo: 2,
        topic: 'x',
        status: 'COMPLETED',
      }),
    ).rejects.toBeInstanceOf(ZodError);
    const p = await createParent('a@example.com');
    await expect(
      addProgressEntry(parentActor(p.user, p.parent), session.id, fatiha),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(addProgressEntry(actor, MISSING, fatiha)).rejects.toBeInstanceOf(NotFoundError);
    expect(await prisma.progressEntry.count()).toBe(0);
  });

  it('keeps attendance on PRESENT once progress exists', async () => {
    const { actor, session } = await setup();
    await addProgressEntry(actor, session.id, fatiha);
    await expect(
      recordAttendance(
        actor,
        session.id,
        { status: 'TEACHER_LEAVE' },
        { now: new Date('2026-11-18T14:05:00Z') },
      ),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(
      (await prisma.attendance.findUniqueOrThrow({ where: { sessionId: session.id } })).status,
    ).toBe('PRESENT');
  });
});

describe('updateProgressEntry', () => {
  beforeEach(resetDb);

  it('changes status and note, audits real changes only', async () => {
    const { actor, session } = await setup();
    const e = await addProgressEntry(actor, session.id, fatiha);

    const done = await updateProgressEntry(actor, e.id, {
      status: 'COMPLETED',
      note: '  well done ',
    });
    expect(done).toMatchObject({ status: 'COMPLETED', note: 'well done' });
    expect(await countAudit('progress.updated')).toBe(1);

    await updateProgressEntry(actor, e.id, { status: 'COMPLETED' }); // no change
    expect(await countAudit('progress.updated')).toBe(1);

    const cleared = await updateProgressEntry(actor, e.id, { note: '' });
    expect(cleared.note).toBeNull();
    expect(await countAudit('progress.updated')).toBe(2);
  });

  it('rejects an empty update, unknown entries and parents', async () => {
    const { actor, session } = await setup();
    const e = await addProgressEntry(actor, session.id, fatiha);
    await expect(updateProgressEntry(actor, e.id, {})).rejects.toBeInstanceOf(ZodError);
    await expect(
      updateProgressEntry(actor, MISSING, { status: 'COMPLETED' }),
    ).rejects.toBeInstanceOf(NotFoundError);
    const p = await createParent('a@example.com');
    await expect(
      updateProgressEntry(parentActor(p.user, p.parent), e.id, { status: 'COMPLETED' }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect((await prisma.progressEntry.findUniqueOrThrow({ where: { id: e.id } })).status).toBe(
      'IN_PROGRESS',
    );
  });
});

describe('deleteProgressEntry', () => {
  beforeEach(resetDb);

  it('deletes the entry and audits a snapshot of what was removed', async () => {
    const { actor, session } = await setup();
    const e = await addProgressEntry(actor, session.id, fatiha);
    await deleteProgressEntry(actor, e.id);
    expect(await prisma.progressEntry.count()).toBe(0);
    const event = await prisma.auditEvent.findFirstOrThrow({
      where: { action: 'progress.deleted' },
    });
    expect(event.entityId).toBe(e.id);
    expect(event.metadata).toMatchObject({
      reference: 'Al-Fatihah ayat 1-7',
      status: 'IN_PROGRESS',
      category: 'QURAN_READING',
    });
  });

  it('rejects unknown entries and parents', async () => {
    const { actor, session } = await setup();
    const e = await addProgressEntry(actor, session.id, fatiha);
    await expect(deleteProgressEntry(actor, MISSING)).rejects.toBeInstanceOf(NotFoundError);
    const p = await createParent('a@example.com');
    await expect(deleteProgressEntry(parentActor(p.user, p.parent), e.id)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(await prisma.progressEntry.count()).toBe(1);
  });
});
