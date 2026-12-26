import { describe, it, expect, beforeEach } from 'vitest';
import { randomUUID } from 'node:crypto';
import { prisma } from '@/server/db/prisma';
import { ForbiddenError, NotFoundError } from '@/server/domain/errors';
import { REPORT_SECTIONS } from '@/server/domain/report-rules';
import { reportStorageKey } from '@/server/integrations/storage/report-storage';
import {
  createReportDraft,
  finalizeReport,
  saveReportReview,
} from '@/server/reports/report-commands';
import {
  getReportDetail,
  getReportPdf,
  listReportsForStudent,
} from '@/server/reports/report-queries';
import {
  resetDb,
  createTeacher,
  createParent,
  createStudent,
  createSchedule,
  presentSession,
  fakeReportDeps,
  teacherActor,
  parentActor,
} from './helpers';

const MISSING = '00000000-0000-4000-8000-000000000000';

async function setup() {
  const t = await createTeacher();
  const a = await createParent('a@example.com');
  const b = await createParent('b@example.com');
  const ali = await createStudent('Ali Khan', [a.parent.id]);
  const sara = await createStudent('Sara Noor', [b.parent.id]);
  const deps = await fakeReportDeps();

  async function insertFinalized(studentId: string, version: number, text: string) {
    const id = randomUUID();
    const key = reportStorageKey(studentId, id);
    await prisma.monthlyReport.create({
      data: {
        id,
        studentId,
        year: 2026,
        month: 11,
        version,
        status: 'FINALIZED',
        overallRating: 'A',
        snapshot: { placeholder: true },
        pdfStorageKey: key,
        finalizedAt: new Date(),
      },
    });
    await deps.storage.put(key, Buffer.from(text));
    return id;
  }

  const aliV1 = await insertFinalized(ali.id, 1, '%PDF-ali-v1');
  const aliV2 = await insertFinalized(ali.id, 2, '%PDF-ali-v2');
  const saraV1 = await insertFinalized(sara.id, 1, '%PDF-sara-v1');
  const aliDraft = (
    await prisma.monthlyReport.create({
      data: { studentId: ali.id, year: 2026, month: 11, version: 3 },
    })
  ).id;
  return { t, a, b, ali, sara, deps, aliV1, aliV2, saraV1, aliDraft };
}

describe('listReportsForStudent', () => {
  beforeEach(resetDb);

  it('gives the teacher every version including drafts', async () => {
    const { t, ali } = await setup();
    const list = await listReportsForStudent(teacherActor(t), ali.id);
    expect(list.map((r) => [r.version, r.status])).toEqual([
      [3, 'DRAFT'],
      [2, 'FINALIZED'],
      [1, 'FINALIZED'],
    ]);
  });

  it('gives a parent only the latest finalized version per month of their own child', async () => {
    const { a, ali, aliV2 } = await setup();
    const list = await listReportsForStudent(parentActor(a.user, a.parent), ali.id);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      id: aliV2,
      version: 2,
      status: 'FINALIZED',
      label: 'November 2026',
    });
  });

  it('treats another family’s child exactly like a missing student', async () => {
    const { a, sara } = await setup();
    const actor = parentActor(a.user, a.parent);
    await expect(listReportsForStudent(actor, sara.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(listReportsForStudent(actor, MISSING)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('getReportPdf', () => {
  beforeEach(resetDb);

  it('lets the teacher download any finalized version', async () => {
    const { t, deps, aliV1, aliV2 } = await setup();
    const one = await getReportPdf(teacherActor(t), aliV1, deps.storage);
    const two = await getReportPdf(teacherActor(t), aliV2, deps.storage);
    expect(Buffer.from(one.bytes).toString()).toBe('%PDF-ali-v1');
    expect(Buffer.from(two.bytes).toString()).toBe('%PDF-ali-v2');
    expect(two.filename).toBe('report-ali-khan-2026-11-v2.pdf');
  });

  it('lets a parent download only the latest finalized report of their own child', async () => {
    const { a, deps, aliV1, aliV2, aliDraft, saraV1 } = await setup();
    const actor = parentActor(a.user, a.parent);
    expect(Buffer.from((await getReportPdf(actor, aliV2, deps.storage)).bytes).toString()).toBe(
      '%PDF-ali-v2',
    );

    // Superseded, draft, another family's report and a missing report all look identical.
    for (const id of [aliV1, aliDraft, saraV1, MISSING, 'not-a-uuid']) {
      await expect(getReportPdf(actor, id, deps.storage)).rejects.toBeInstanceOf(NotFoundError);
    }
  });

  it('never serves a draft, even to the teacher', async () => {
    const { t, deps, aliDraft } = await setup();
    await expect(getReportPdf(teacherActor(t), aliDraft, deps.storage)).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

describe('getReportDetail', () => {
  beforeEach(resetDb);

  async function realReports() {
    const t = await createTeacher();
    const a = await createParent('a@example.com');
    const s = await createStudent('Ali', [a.parent.id]);
    const sch = await createSchedule(s.id, { weekday: 3, effectiveFrom: '2026-10-01' });
    await presentSession(s.id, sch.id, '2026-11-04');
    return { t, a, s, actor: teacherActor(t) };
  }

  it('shows a draft with live facts and the remaining blockers', async () => {
    const { actor, s } = await realReports();
    const clock = { now: new Date('2026-12-05T08:00:00Z') };
    const draft = await createReportDraft(actor, { studentId: s.id, month: '2026-11' }, clock);
    const detail = await getReportDetail(actor, draft.id, clock);
    expect(detail.kind).toBe('draft');
    if (detail.kind !== 'draft') return;
    expect(detail.facts.attendance.fraction).toBe('1 / 1');
    expect(detail.blockers.join(' ')).toMatch(/Review and confirm/);
    expect(detail.blockers.join(' ')).toMatch(/overall rating/);
  });

  it('shows a finalized report from its frozen snapshot, and is teacher-only', async () => {
    const { actor, s, a } = await realReports();
    const clock = { now: new Date('2026-12-05T08:00:00Z') };
    const deps = await fakeReportDeps();
    const draft = await createReportDraft(actor, { studentId: s.id, month: '2026-11' }, clock);
    await saveReportReview(actor, draft.id, {
      overallRating: 'A',
      reviewedSections: [...REPORT_SECTIONS],
    });
    await finalizeReport(actor, draft.id, clock, deps);

    const detail = await getReportDetail(actor, draft.id, clock);
    expect(detail.kind).toBe('finalized');
    if (detail.kind !== 'finalized') return;
    expect(detail.snapshot.review.overallRating).toBe('A');
    await expect(
      getReportDetail(parentActor(a.user, a.parent), draft.id, clock),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(getReportDetail(actor, MISSING, clock)).rejects.toBeInstanceOf(NotFoundError);
  });
});
