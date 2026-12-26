import { describe, it, expect, beforeEach } from 'vitest';
import { ZodError } from 'zod';
import { prisma } from '@/server/db/prisma';
import { ForbiddenError, NotFoundError, ValidationError } from '@/server/domain/errors';
import { REPORT_SECTIONS } from '@/server/domain/report-rules';
import { reportSnapshotSchema } from '@/server/domain/report-snapshot';
import {
  createReportDraft,
  finalizeReport,
  reloadProgressText,
  saveReportReview,
} from '@/server/reports/report-commands';
import { reportStorageKey } from '@/server/integrations/storage/report-storage';
import {
  resetDb,
  createTeacher,
  createParent,
  createStudent,
  createSchedule,
  createSession,
  presentSession,
  fakeReportDeps,
  teacherActor,
  parentActor,
} from './helpers';

const NOW = new Date('2026-12-05T08:00:00Z'); // 2026-12-05 in Karachi: November is over
const clock = { now: NOW };
const MISSING = '00000000-0000-4000-8000-000000000000';
const countAudit = (action: string) => prisma.auditEvent.count({ where: { action } });

const fullReview = {
  quranReading: 'Memorized Al-Fatihah 1-3',
  tajweed: 'Ikhfa introduced',
  duasSurahs: '',
  behaviorFocus: 'Attentive',
  teacherComments: 'Good month',
  overallRating: 'B',
  reviewedSections: [...REPORT_SECTIONS],
};

// November: one attended class (with lesson and progress), one student absence, one teacher leave.
async function setupNovember() {
  const t = await createTeacher();
  const s = await createStudent('Ali');
  const sch = await createSchedule(s.id, { weekday: 3, effectiveFrom: '2026-10-01' });
  const attended = await presentSession(s.id, sch.id, '2026-11-04');
  await prisma.lessonRecord.create({
    data: { sessionId: attended.id, sabaqJadeed: 'Fatiha 1-3', homeworkRemarks: 'Revise' },
  });
  await prisma.progressEntry.create({
    data: {
      sessionId: attended.id,
      studentId: s.id,
      category: 'QURAN_READING',
      surahNumber: 1,
      ayahFrom: 1,
      ayahTo: 3,
      status: 'COMPLETED',
    },
  });
  const absent = await createSession(sch.id, s.id, '2026-11-11');
  await prisma.attendance.create({ data: { sessionId: absent.id, status: 'STUDENT_ABSENT' } });
  await prisma.classSession.update({ where: { id: absent.id }, data: { status: 'COMPLETED' } });
  const leave = await createSession(sch.id, s.id, '2026-11-18');
  await prisma.attendance.create({ data: { sessionId: leave.id, status: 'TEACHER_LEAVE' } });
  await prisma.classSession.update({ where: { id: leave.id }, data: { status: 'CANCELLED' } });
  return { t, s, sch, actor: teacherActor(t) };
}

async function draftAndReview(
  actor: ReturnType<typeof teacherActor>,
  studentId: string,
  month = '2026-11',
) {
  const draft = await createReportDraft(actor, { studentId, month }, clock);
  await saveReportReview(actor, draft.id, fullReview);
  return draft;
}

describe('createReportDraft', () => {
  beforeEach(resetDb);

  it('creates version 1, pre-fills only the progress sections from records and invents nothing else', async () => {
    const { actor, s } = await setupNovember();
    const draft = await createReportDraft(actor, { studentId: s.id, month: '2026-11' }, clock);
    expect(draft).toMatchObject({
      version: 1,
      status: 'DRAFT',
      year: 2026,
      month: 11,
      reviewedSections: [],
    });
    expect(draft.review).toEqual({
      quranReading: 'Al-Fatihah ayat 1-3: completed',
      tajweed: null,
      duasSurahs: null,
      behaviorFocus: null,
      teacherComments: null,
      overallRating: null,
    });
    expect(await countAudit('report.draft_created')).toBe(1);
  });

  it('returns the existing draft instead of creating another, even under concurrency', async () => {
    const { actor, s } = await setupNovember();
    const results = await Promise.all([
      createReportDraft(actor, { studentId: s.id, month: '2026-11' }, clock),
      createReportDraft(actor, { studentId: s.id, month: '2026-11' }, clock),
      createReportDraft(actor, { studentId: s.id, month: '2026-11' }, clock),
    ]);
    expect(new Set(results.map((r) => r.id)).size).toBe(1);
    expect(await prisma.monthlyReport.count()).toBe(1);
  });

  it('rejects a month that has not started, an unknown student, bad input and parents', async () => {
    const { actor, s } = await setupNovember();
    await expect(
      createReportDraft(actor, { studentId: s.id, month: '2027-01' }, clock),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      createReportDraft(actor, { studentId: MISSING, month: '2026-11' }, clock),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      createReportDraft(actor, { studentId: s.id, month: '2026-13' }, clock),
    ).rejects.toBeInstanceOf(ZodError);
    const p = await createParent('a@example.com');
    await expect(
      createReportDraft(
        parentActor(p.user, p.parent),
        { studentId: s.id, month: '2026-11' },
        clock,
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(await prisma.monthlyReport.count()).toBe(0);
  });
});

describe('saveReportReview and reloadProgressText', () => {
  beforeEach(resetDb);

  it('stores the teacher’s review and treats blanks as empty', async () => {
    const { actor, s } = await setupNovember();
    const draft = await createReportDraft(actor, { studentId: s.id, month: '2026-11' }, clock);
    const saved = await saveReportReview(actor, draft.id, {
      ...fullReview,
      quranReading: '  Edited  ',
      duasSurahs: '  ',
    });
    expect(saved.review).toMatchObject({
      quranReading: 'Edited',
      duasSurahs: null,
      overallRating: 'B',
      teacherComments: 'Good month',
    });
    expect(saved.reviewedSections).toEqual([...REPORT_SECTIONS]);
  });

  it('rejects an invalid rating, unknown ids and parents', async () => {
    const { actor, s } = await setupNovember();
    const draft = await createReportDraft(actor, { studentId: s.id, month: '2026-11' }, clock);
    await expect(saveReportReview(actor, draft.id, { overallRating: 'E' })).rejects.toBeInstanceOf(
      ZodError,
    );
    await expect(saveReportReview(actor, MISSING, fullReview)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    const p = await createParent('a@example.com');
    await expect(
      saveReportReview(parentActor(p.user, p.parent), draft.id, fullReview),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('reloads the progress text from current records and clears only those confirmations', async () => {
    const { actor, s } = await setupNovember();
    const draft = await draftAndReview(actor, s.id);
    const attended = await prisma.classSession.findFirstOrThrow({
      where: { studentId: s.id, localDate: new Date('2026-11-04T00:00:00Z') },
    });
    await prisma.progressEntry.create({
      data: {
        sessionId: attended.id,
        studentId: s.id,
        category: 'TAJWEED',
        topic: 'Idgham',
        status: 'IN_PROGRESS',
      },
    });

    const reloaded = await reloadProgressText(actor, draft.id, clock);
    expect(reloaded.review.quranReading).toBe('Al-Fatihah ayat 1-3: completed');
    expect(reloaded.review.tajweed).toBe('Idgham: in progress');
    expect(reloaded.review.duasSurahs).toBeNull();
    expect(reloaded.reviewedSections.sort()).toEqual(['BEHAVIOR_FOCUS', 'TEACHER_COMMENTS']);
    expect(reloaded.review.behaviorFocus).toBe('Attentive'); // teacher-written text untouched
  });
});

describe('finalizeReport', () => {
  beforeEach(resetDb);

  it('refuses until everything is reviewed and rated', async () => {
    const { actor, s } = await setupNovember();
    const deps = await fakeReportDeps();
    const draft = await createReportDraft(actor, { studentId: s.id, month: '2026-11' }, clock);
    const attempt = finalizeReport(actor, draft.id, clock, deps);
    await expect(attempt).rejects.toBeInstanceOf(ValidationError);
    await expect(attempt).rejects.toThrow(/Review and confirm.*Choose an overall rating/);
    expect((await prisma.monthlyReport.findUniqueOrThrow({ where: { id: draft.id } })).status).toBe(
      'DRAFT',
    );
    expect(deps.rendered).toHaveLength(0);
  });

  it('refuses before the month is over', async () => {
    const { actor, s } = await setupNovember();
    const deps = await fakeReportDeps();
    const draft = await draftAndReview(actor, s.id, '2026-12');
    await expect(finalizeReport(actor, draft.id, clock, deps)).rejects.toThrow(/not over yet/);
  });

  it('refuses while a past class in the month has no attendance', async () => {
    const { actor, s, sch } = await setupNovember();
    await createSession(sch.id, s.id, '2026-11-25'); // still SCHEDULED
    const deps = await fakeReportDeps();
    const draft = await draftAndReview(actor, s.id);
    await expect(finalizeReport(actor, draft.id, clock, deps)).rejects.toThrow(
      /1 past class has no attendance recorded/,
    );
  });

  it('freezes a snapshot with the facts and the review, stores the PDF privately and audits it', async () => {
    const { actor, s } = await setupNovember();
    const deps = await fakeReportDeps();
    const draft = await draftAndReview(actor, s.id);

    const view = await finalizeReport(actor, draft.id, clock, deps);
    expect(view).toMatchObject({ status: 'FINALIZED', version: 1, hasPdf: true });
    expect(view.finalizedAt).toEqual(NOW);

    const row = await prisma.monthlyReport.findUniqueOrThrow({ where: { id: draft.id } });
    const snap = reportSnapshotSchema.parse(row.snapshot);
    expect(snap.attendance).toMatchObject({
      present: 1,
      studentAbsent: 1,
      teacherLeave: 1,
      eligible: 2,
      percentage: 50,
      fraction: '1 / 2',
    });
    expect(snap.teaching).toMatchObject({ totalMinutes: 60, isEstimated: true });
    expect(snap.classLog.map((r) => [r.date, r.attendance])).toEqual([
      ['2026-11-04', 'PRESENT'],
      ['2026-11-11', 'STUDENT_ABSENT'],
      ['2026-11-18', 'TEACHER_LEAVE'],
    ]);
    expect(snap.classLog[0]).toMatchObject({
      sabaqJadeed: 'Fatiha 1-3',
      homeworkRemarks: 'Revise',
    });
    expect(snap.review).toMatchObject({
      behaviorFocus: 'Attentive',
      overallRating: 'B',
      duasSurahs: null,
    });
    expect(snap.student.fullName).toBe('Ali');
    expect(snap.finalizedAt).toBe(NOW.toISOString());

    expect(row.pdfStorageKey).toBe(reportStorageKey(s.id, draft.id));
    expect(Buffer.from((await deps.storage.get(row.pdfStorageKey!))!).toString()).toMatch(
      /^%PDF-fake/,
    );
    expect(deps.rendered).toHaveLength(1);
    expect(deps.rendered[0]).toContain('Monthly Parent Report');
    expect(deps.rendered[0]).toContain('Ali');
    expect(await countAudit('report.finalized')).toBe(1);
  });

  it('cannot be finalized or edited twice', async () => {
    const { actor, s } = await setupNovember();
    const deps = await fakeReportDeps();
    const draft = await draftAndReview(actor, s.id);
    await finalizeReport(actor, draft.id, clock, deps);
    await expect(finalizeReport(actor, draft.id, clock, deps)).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(
      saveReportReview(actor, draft.id, { ...fullReview, teacherComments: 'sneaky' }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(reloadProgressText(actor, draft.id, clock)).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(
      (await prisma.monthlyReport.findUniqueOrThrow({ where: { id: draft.id } })).teacherComments,
    ).toBe('Good month');
  });

  it('stays a draft and writes no audit event when rendering or storage fails', async () => {
    const { actor, s } = await setupNovember();
    const draft = await draftAndReview(actor, s.id);
    const good = await fakeReportDeps();

    await expect(
      finalizeReport(actor, draft.id, clock, {
        storage: good.storage,
        renderPdf: async () => {
          throw new Error('chromium crashed');
        },
      }),
    ).rejects.toThrow('chromium crashed');
    await expect(
      finalizeReport(actor, draft.id, clock, {
        renderPdf: good.renderPdf,
        storage: {
          put: async () => {
            throw new Error('disk full');
          },
          get: async () => null,
        },
      }),
    ).rejects.toThrow('disk full');

    expect((await prisma.monthlyReport.findUniqueOrThrow({ where: { id: draft.id } })).status).toBe(
      'DRAFT',
    );
    expect(await countAudit('report.finalized')).toBe(0);
    await finalizeReport(actor, draft.id, clock, good); // a retry works
  });

  it('forbids parents', async () => {
    const { actor, s } = await setupNovember();
    const draft = await draftAndReview(actor, s.id);
    const p = await createParent('a@example.com');
    await expect(
      finalizeReport(parentActor(p.user, p.parent), draft.id, clock, await fakeReportDeps()),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe('report versions', () => {
  beforeEach(resetDb);

  it('keeps a finalized report reproducible and corrects it with a new version', async () => {
    const { actor, s, sch } = await setupNovember();
    const deps = await fakeReportDeps();
    const v1 = await draftAndReview(actor, s.id);
    await finalizeReport(actor, v1.id, clock, deps);
    const v1Row = await prisma.monthlyReport.findUniqueOrThrow({ where: { id: v1.id } });
    const v1Bytes = Buffer.from((await deps.storage.get(v1Row.pdfStorageKey!))!);

    // The underlying records change afterwards.
    await prisma.lessonRecord.updateMany({ data: { sabaqJadeed: 'CHANGED' } });
    const extra = await presentSession(s.id, sch.id, '2026-11-25');
    await prisma.lessonRecord.create({
      data: { sessionId: extra.id, sabaqJadeed: 'Late addition' },
    });

    // v1 is untouched, in the database and in storage, and the database refuses edits.
    const after = await prisma.monthlyReport.findUniqueOrThrow({ where: { id: v1.id } });
    expect(after.snapshot).toEqual(v1Row.snapshot);
    expect(Buffer.from((await deps.storage.get(after.pdfStorageKey!))!).equals(v1Bytes)).toBe(true);
    await expect(
      prisma.monthlyReport.update({ where: { id: v1.id }, data: { teacherComments: 'x' } }),
    ).rejects.toThrow();

    // A correction is version 2: it keeps the teacher's text but needs fresh confirmation.
    const v2 = await createReportDraft(actor, { studentId: s.id, month: '2026-11' }, clock);
    expect(v2).toMatchObject({ version: 2, status: 'DRAFT', reviewedSections: [] });
    expect(v2.review).toMatchObject({
      behaviorFocus: 'Attentive',
      teacherComments: 'Good month',
      overallRating: 'B',
    });
    await expect(finalizeReport(actor, v2.id, clock, deps)).rejects.toThrow(/Review and confirm/);

    await saveReportReview(actor, v2.id, fullReview);
    await finalizeReport(actor, v2.id, clock, deps);

    const snap1 = reportSnapshotSchema.parse(
      (await prisma.monthlyReport.findUniqueOrThrow({ where: { id: v1.id } })).snapshot,
    );
    const snap2 = reportSnapshotSchema.parse(
      (await prisma.monthlyReport.findUniqueOrThrow({ where: { id: v2.id } })).snapshot,
    );
    expect(snap1.attendance.fraction).toBe('1 / 2');
    expect(snap2.attendance.fraction).toBe('2 / 3');
    expect(snap1.classLog).toHaveLength(3);
    expect(snap2.classLog).toHaveLength(4);
    expect(snap1.classLog[0]?.sabaqJadeed).toBe('Fatiha 1-3');
    expect(snap2.classLog[0]?.sabaqJadeed).toBe('CHANGED');
    expect(snap2.version).toBe(2);
    expect(await prisma.monthlyReport.count({ where: { studentId: s.id } })).toBe(2);
  });
});
