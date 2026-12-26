import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '@/server/db/prisma';
import { resetDb, createStudent } from './helpers';

const draft = (studentId: string, o: Record<string, unknown> = {}) => ({
  studentId,
  year: 2026,
  month: 11,
  version: 1,
  ...o,
});
const finalized = {
  status: 'FINALIZED' as const,
  overallRating: 'A' as const,
  snapshot: { ok: true },
  pdfStorageKey: 'reports/x/y.pdf',
  finalizedAt: new Date('2026-12-05T08:00:00Z'),
};

describe('monthly report constraints (PostgreSQL)', () => {
  beforeEach(resetDb);

  it('rejects an invalid month, year or version', async () => {
    const s = await createStudent('Ali');
    for (const o of [{ month: 0 }, { month: 13 }, { year: 1999 }, { year: 2101 }, { version: 0 }]) {
      await expect(prisma.monthlyReport.create({ data: draft(s.id, o) })).rejects.toThrow();
    }
  });

  it('rejects a duplicate version but allows other versions, months and students', async () => {
    const a = await createStudent('Ali');
    const b = await createStudent('Sara');
    await prisma.monthlyReport.create({ data: draft(a.id, finalized) });
    await expect(
      prisma.monthlyReport.create({ data: draft(a.id, finalized) }),
    ).rejects.toMatchObject({ code: 'P2002' });
    await prisma.monthlyReport.create({ data: draft(a.id, { ...finalized, version: 2 }) });
    await prisma.monthlyReport.create({ data: draft(a.id, { month: 10 }) });
    await prisma.monthlyReport.create({ data: draft(b.id) });
    expect(await prisma.monthlyReport.count()).toBe(4);
  });

  it('allows only one open draft per student and month', async () => {
    const s = await createStudent('Ali');
    await prisma.monthlyReport.create({ data: draft(s.id, finalized) });
    await prisma.monthlyReport.create({ data: draft(s.id, { version: 2 }) });
    await expect(
      prisma.monthlyReport.create({ data: draft(s.id, { version: 3 }) }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('requires a finalized report to have a snapshot, a PDF key, a date and a rating, and a draft to have none', async () => {
    const s = await createStudent('Ali');
    for (const missing of ['snapshot', 'pdfStorageKey', 'finalizedAt', 'overallRating']) {
      const data = { ...finalized, [missing]: null } as Record<string, unknown>;
      await expect(
        prisma.monthlyReport.create({
          data: draft(s.id, {
            ...data,
            snapshot: missing === 'snapshot' ? undefined : finalized.snapshot,
          }),
        }),
      ).rejects.toThrow();
    }
    await expect(
      prisma.monthlyReport.create({ data: draft(s.id, { snapshot: { x: 1 } }) }),
    ).rejects.toThrow();
  });

  it('lets a draft become finalized once, then freezes it', async () => {
    const s = await createStudent('Ali');
    const r = await prisma.monthlyReport.create({ data: draft(s.id, { teacherComments: 'hi' }) });
    await prisma.monthlyReport.update({ where: { id: r.id }, data: finalized });

    await expect(
      prisma.monthlyReport.update({ where: { id: r.id }, data: { teacherComments: 'changed' } }),
    ).rejects.toThrow();
    await expect(
      prisma.monthlyReport.update({ where: { id: r.id }, data: { snapshot: { ok: false } } }),
    ).rejects.toThrow();
    await expect(prisma.monthlyReport.delete({ where: { id: r.id } })).rejects.toThrow();
    const row = await prisma.monthlyReport.findUniqueOrThrow({ where: { id: r.id } });
    expect(row.teacherComments).toBe('hi');
    expect(row.status).toBe('FINALIZED');
  });

  it('still allows deleting a draft', async () => {
    const s = await createStudent('Ali');
    const r = await prisma.monthlyReport.create({ data: draft(s.id) });
    await prisma.monthlyReport.delete({ where: { id: r.id } });
    expect(await prisma.monthlyReport.count()).toBe(0);
  });

  it('keeps a student with reports from being deleted', async () => {
    const s = await createStudent('Ali');
    await prisma.monthlyReport.create({ data: draft(s.id) });
    await expect(prisma.student.delete({ where: { id: s.id } })).rejects.toThrow();
  });
});
