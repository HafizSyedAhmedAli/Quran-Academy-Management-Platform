import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '@/server/db/prisma';
import { REPORT_SECTIONS } from '@/server/domain/report-rules';
import { reportSnapshotSchema } from '@/server/domain/report-snapshot';
import {
  createReportDraft,
  finalizeReport,
  saveReportReview,
} from '@/server/reports/report-commands';
import {
  resetDb,
  createTeacher,
  createStudent,
  createSchedule,
  presentSession,
  fakeReportDeps,
  teacherActor,
} from './helpers';

const clock = { now: new Date('2026-12-05T08:00:00Z') };

describe('report header', () => {
  beforeEach(resetDb);

  it('freezes the class level into the snapshot and the PDF source', async () => {
    const t = await createTeacher();
    const actor = teacherActor(t);
    const s = await createStudent('Ali Khan');
    await prisma.student.update({ where: { id: s.id }, data: { classLevel: 'Grade 5' } });
    const sch = await createSchedule(s.id, { weekday: 3, effectiveFrom: '2026-10-01' });
    await presentSession(s.id, sch.id, '2026-11-04');

    const deps = await fakeReportDeps();
    const draft = await createReportDraft(actor, { studentId: s.id, month: '2026-11' }, clock);
    await saveReportReview(actor, draft.id, {
      overallRating: 'B',
      reviewedSections: [...REPORT_SECTIONS],
    });
    await finalizeReport(actor, draft.id, clock, deps);

    const row = await prisma.monthlyReport.findUniqueOrThrow({ where: { id: draft.id } });
    expect(reportSnapshotSchema.parse(row.snapshot).student.classLevel).toBe('Grade 5');
    expect(deps.rendered[0]).toContain('Class / Level');
    expect(deps.rendered[0]).toContain('Grade 5');

    // Changing it later does not touch the frozen report.
    await prisma.student.update({ where: { id: s.id }, data: { classLevel: 'Grade 6' } });
    const after = await prisma.monthlyReport.findUniqueOrThrow({ where: { id: draft.id } });
    expect(reportSnapshotSchema.parse(after.snapshot).student.classLevel).toBe('Grade 5');
  });
});
