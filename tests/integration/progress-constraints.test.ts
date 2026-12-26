import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '@/server/db/prisma';
import { resetDb, createStudent, createSchedule, createSession } from './helpers';

const quran = {
  category: 'QURAN_READING' as const,
  surahNumber: 1,
  ayahFrom: 1,
  ayahTo: 7,
  status: 'COMPLETED' as const,
};

async function setup() {
  const s = await createStudent('Ali');
  const sch = await createSchedule(s.id);
  const session = await createSession(sch.id, s.id);
  const create = (data: Record<string, unknown>) =>
    prisma.progressEntry.create({
      data: { sessionId: session.id, studentId: s.id, ...quran, ...data },
    });
  return { s, sch, session, create };
}

describe('progress entry constraints (PostgreSQL)', () => {
  beforeEach(resetDb);

  it('accepts every valid shape', async () => {
    const { create } = await setup();
    await create({});
    await create({
      category: 'TAJWEED',
      surahNumber: null,
      ayahFrom: null,
      ayahTo: null,
      topic: 'Ikhfa',
    });
    await create({
      category: 'DUA_SURAH',
      surahNumber: null,
      ayahFrom: null,
      ayahTo: null,
      topic: 'Dua before eating',
    });
    await create({ category: 'DUA_SURAH', surahNumber: 112, ayahFrom: 1, ayahTo: 4 });
    expect(await prisma.progressEntry.count()).toBe(4);
  });

  it.each([
    ['Quran reading without a surah', { surahNumber: null, ayahFrom: null, ayahTo: null }],
    ['Quran reading with a topic', { topic: 'Ikhfa' }],
    [
      'Tajweed without a topic',
      { category: 'TAJWEED', surahNumber: null, ayahFrom: null, ayahTo: null },
    ],
    ['Tajweed with a surah range', { category: 'TAJWEED', topic: 'Ikhfa' }],
    ['Dua/Surah with both', { category: 'DUA_SURAH', topic: 'Dua' }],
    [
      'Dua/Surah with neither',
      { category: 'DUA_SURAH', surahNumber: null, ayahFrom: null, ayahTo: null },
    ],
    ['surah 0', { surahNumber: 0 }],
    ['surah 115', { surahNumber: 115 }],
    ['last ayah before first', { ayahFrom: 5, ayahTo: 3 }],
    ['first ayah 0', { ayahFrom: 0 }],
    ['partial ayah range', { ayahTo: null }],
    [
      'blank topic',
      { category: 'TAJWEED', surahNumber: null, ayahFrom: null, ayahTo: null, topic: '   ' },
    ],
    ['over-long note', { note: 'x'.repeat(1001) }],
  ])('rejects %s', async (_name, override) => {
    const { create } = await setup();
    await expect(create(override)).rejects.toThrow();
    expect(await prisma.progressEntry.count()).toBe(0);
  });

  it('rejects an entry whose student differs from the class’s student', async () => {
    const { session } = await setup();
    const other = await createStudent('Sara');
    await expect(
      prisma.progressEntry.create({
        data: { sessionId: session.id, studentId: other.id, ...quran },
      }),
    ).rejects.toThrow();
  });

  it('protects history: a class with progress entries cannot be deleted', async () => {
    const { create, session } = await setup();
    await create({});
    await expect(prisma.classSession.delete({ where: { id: session.id } })).rejects.toThrow();
  });
});
