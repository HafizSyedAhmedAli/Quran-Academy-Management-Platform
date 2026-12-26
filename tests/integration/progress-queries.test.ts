import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '@/server/db/prisma';
import { ForbiddenError, NotFoundError } from '@/server/domain/errors';
import { getProgressOverview, listSessionProgress } from '@/server/progress/progress-queries';
import {
  resetDb,
  createTeacher,
  createParent,
  createStudent,
  createSchedule,
  presentSession,
  teacherActor,
  parentActor,
} from './helpers';

const MISSING = '00000000-0000-4000-8000-000000000000';

async function setup() {
  const t = await createTeacher();
  const a = await createParent('a@example.com');
  const b = await createParent('b@example.com');
  const ali = await createStudent('Ali', [a.parent.id]);
  const sara = await createStudent('Sara', [b.parent.id]);
  const aliSch = await createSchedule(ali.id, { weekday: 3 });
  const saraSch = await createSchedule(sara.id, { weekday: 3 });
  const early = await presentSession(ali.id, aliSch.id, '2026-11-11');
  const late = await presentSession(ali.id, aliSch.id, '2026-11-18');
  const saraSession = await presentSession(sara.id, saraSch.id, '2026-11-18');
  const add = (sessionId: string, studentId: string, data: Record<string, unknown>) =>
    prisma.progressEntry.create({
      data: { sessionId, studentId, category: 'QURAN_READING', status: 'COMPLETED', ...data },
    });
  return { t, a, b, ali, sara, early, late, saraSession, add };
}

describe('getProgressOverview', () => {
  beforeEach(resetDb);

  it('summarizes with the latest decision winning and gives the teacher entries with notes', async () => {
    const { t, ali, early, late, add } = await setup();
    await add(early.id, ali.id, {
      surahNumber: 2,
      ayahFrom: 1,
      ayahTo: 5,
      status: 'IN_PROGRESS',
      note: 'secret note',
    });
    await add(late.id, ali.id, { surahNumber: 2, ayahFrom: 1, ayahTo: 3 });
    await add(early.id, ali.id, { category: 'TAJWEED', topic: 'Ikhfa' });

    const o = await getProgressOverview(teacherActor(t), ali.id);
    expect(o.student.fullName).toBe('Ali');
    expect(o.lines.QURAN_READING).toEqual([
      'Al-Baqarah ayat 1-3: completed',
      'Al-Baqarah ayat 4-5: in progress',
    ]);
    expect(o.lines.TAJWEED).toEqual(['Ikhfa: completed']);
    expect(o.entries).toHaveLength(3);
    expect(o.entries.some((e) => e.note === 'secret note')).toBe(true);
  });

  it('applies a later in-progress decision over an earlier completion', async () => {
    const { t, ali, early, late, add } = await setup();
    await add(early.id, ali.id, { surahNumber: 1, ayahFrom: 1, ayahTo: 7 });
    await add(late.id, ali.id, { surahNumber: 1, ayahFrom: 1, ayahTo: 7, status: 'IN_PROGRESS' });
    const o = await getProgressOverview(teacherActor(t), ali.id);
    expect(o.lines.QURAN_READING).toEqual(['Al-Fatihah ayat 1-7: in progress']);
  });

  it('shows a parent the summary of their own child, without notes or entries', async () => {
    const { a, ali, sara, saraSession, early, add } = await setup();
    await add(early.id, ali.id, {
      surahNumber: 1,
      ayahFrom: 1,
      ayahTo: 7,
      note: 'private teacher note',
    });
    await add(saraSession.id, sara.id, { surahNumber: 112, ayahFrom: 1, ayahTo: 4 });

    const o = await getProgressOverview(parentActor(a.user, a.parent), ali.id);
    expect(o.lines.QURAN_READING).toEqual(['Al-Fatihah ayat 1-7: completed']);
    expect(o.entries).toEqual([]);
    const text = JSON.stringify(o);
    expect(text).not.toContain('private teacher note');
    expect(text).not.toContain('Al-Ikhlas');
  });

  it('rejects a parent asking for another family’s child, exactly like a missing student', async () => {
    const { a, sara } = await setup();
    const actor = parentActor(a.user, a.parent);
    await expect(getProgressOverview(actor, sara.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(getProgressOverview(actor, MISSING)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('listSessionProgress', () => {
  beforeEach(resetDb);

  it('lists a class’s entries with notes for the teacher only', async () => {
    const { t, a, ali, early, add } = await setup();
    await add(early.id, ali.id, { surahNumber: 1, ayahFrom: 1, ayahTo: 7, note: 'good' });
    const list = await listSessionProgress(teacherActor(t), early.id);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ reference: 'Al-Fatihah ayat 1-7', note: 'good' });
    await expect(
      listSessionProgress(parentActor(a.user, a.parent), early.id),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
