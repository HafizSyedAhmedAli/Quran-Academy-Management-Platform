import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '@/server/db/prisma';
import { resetDb, createStudent, createSchedule, createSession } from './helpers';

async function setup() {
  const s = await createStudent('Ali');
  const sch = await createSchedule(s.id);
  const session = await createSession(sch.id, s.id);
  return { s, sch, session };
}

describe('class operations constraints (PostgreSQL)', () => {
  beforeEach(resetDb);

  it('rejects an actual end without a start, and an end that is not after the start', async () => {
    const { session } = await setup();
    await expect(
      prisma.classSession.update({ where: { id: session.id }, data: { actualEnd: new Date() } }),
    ).rejects.toThrow();
    const t = new Date('2026-11-18T14:05:00Z');
    await expect(
      prisma.classSession.update({
        where: { id: session.id },
        data: { actualStart: t, actualEnd: t },
      }),
    ).rejects.toThrow();
    await prisma.classSession.update({
      where: { id: session.id },
      data: { actualStart: t, actualEnd: new Date(t.getTime() + 1000) },
    });
  });

  it('allows one attendance row and one lesson record per session', async () => {
    const { session } = await setup();
    await prisma.attendance.create({ data: { sessionId: session.id, status: 'PRESENT' } });
    await expect(
      prisma.attendance.create({ data: { sessionId: session.id, status: 'STUDENT_ABSENT' } }),
    ).rejects.toMatchObject({ code: 'P2002' });

    await prisma.lessonRecord.create({ data: { sessionId: session.id, sabaqJadeed: 'Fatiha' } });
    await expect(
      prisma.lessonRecord.create({ data: { sessionId: session.id, sabaqJadeed: 'Again' } }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('rejects an empty lesson record and over-long text', async () => {
    const { session } = await setup();
    await expect(prisma.lessonRecord.create({ data: { sessionId: session.id } })).rejects.toThrow();
    await expect(
      prisma.lessonRecord.create({
        data: { sessionId: session.id, sabaqJadeed: 'x'.repeat(2001) },
      }),
    ).rejects.toThrow();
  });

  it('protects history: a session with attendance or a lesson cannot be deleted', async () => {
    const { s, sch } = await setup();
    const a = await createSession(sch.id, s.id, '2026-11-25');
    const b = await createSession(sch.id, s.id, '2026-12-02');
    await prisma.attendance.create({ data: { sessionId: a.id, status: 'PRESENT' } });
    await prisma.lessonRecord.create({ data: { sessionId: b.id, sabaqJadeed: 'Fatiha' } });
    await expect(prisma.classSession.delete({ where: { id: a.id } })).rejects.toThrow();
    await expect(prisma.classSession.delete({ where: { id: b.id } })).rejects.toThrow();
  });
});
