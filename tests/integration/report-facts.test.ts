import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '@/server/db/prisma';
import { loadReportFacts } from '@/server/reports/report-facts-loader';
import { resetDb, createStudent, createSchedule, createSession, presentSession } from './helpers';

describe('loadReportFacts month boundaries', () => {
  beforeEach(resetDb);

  it('includes only classes dated within the month and ignores other students', async () => {
    const s = await createStudent('Ali');
    const other = await createStudent('Sara');
    const sch = await createSchedule(s.id, { weekday: 1, effectiveFrom: '2026-10-01' });
    const otherSch = await createSchedule(other.id, { weekday: 1, effectiveFrom: '2026-10-01' });

    const oct31 = await presentSession(s.id, sch.id, '2026-10-31');
    const nov1 = await presentSession(s.id, sch.id, '2026-11-01');
    await presentSession(s.id, sch.id, '2026-11-30');
    await presentSession(s.id, sch.id, '2026-12-01');
    await presentSession(other.id, otherSch.id, '2026-11-15');

    await prisma.progressEntry.create({
      data: {
        sessionId: oct31.id,
        studentId: s.id,
        category: 'TAJWEED',
        topic: 'Idgham',
        status: 'COMPLETED',
      },
    });
    await prisma.progressEntry.create({
      data: {
        sessionId: nov1.id,
        studentId: s.id,
        category: 'TAJWEED',
        topic: 'Ikhfa',
        status: 'COMPLETED',
      },
    });

    const f = await loadReportFacts(prisma, s.id, 2026, 11, '2026-12-05');
    expect(f.classLog.map((r) => r.date)).toEqual(['2026-11-01', '2026-11-30']);
    expect(f.attendance).toMatchObject({ present: 2, eligible: 2, fraction: '2 / 2' });
    expect(f.progressLines.TAJWEED).toEqual(['Ikhfa: completed']);
  });

  it('reports past classes that still have no attendance', async () => {
    const s = await createStudent('Ali');
    const sch = await createSchedule(s.id, { weekday: 1, effectiveFrom: '2026-10-01' });
    await createSession(sch.id, s.id, '2026-11-10'); // SCHEDULED, never recorded
    await createSession(sch.id, s.id, '2026-11-17');
    const f = await loadReportFacts(prisma, s.id, 2026, 11, '2026-12-05');
    expect(f.unrecordedSessions).toBe(2);
    expect(f.classLog).toEqual([]);
    expect(f.attendance.eligible).toBe(0);
  });
});
