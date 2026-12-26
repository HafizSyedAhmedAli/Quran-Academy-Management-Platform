import { prisma } from '@/server/db/prisma';
import type { Actor } from '@/server/domain/access-policy';
import { NotFoundError, ValidationError } from '@/server/domain/errors';
import {
  describeEntry,
  type ProgressCategory,
  type ProgressStatus,
} from '@/server/domain/progress-rules';
import { progressCreateSchema, progressUpdateSchema } from '@/server/domain/progress-schemas';
import { parseId, requireTeacher } from '@/server/students/shared';

export type ProgressEntryView = {
  id: string;
  sessionId: string;
  category: ProgressCategory;
  reference: string;
  status: ProgressStatus;
  note: string | null;
};

type Row = {
  id: string;
  sessionId: string;
  category: ProgressCategory;
  surahNumber: number | null;
  ayahFrom: number | null;
  ayahTo: number | null;
  topic: string | null;
  status: ProgressStatus;
  note: string | null;
};

export const toEntryView = (r: Row): ProgressEntryView => ({
  id: r.id,
  sessionId: r.sessionId,
  category: r.category,
  reference: describeEntry(r),
  status: r.status,
  note: r.note,
});

const audit = (
  actor: Actor,
  action: string,
  entityId: string,
  metadata: Record<string, string>,
) => ({
  actorId: actor.userId,
  action,
  entity: 'ProgressEntry',
  entityId,
  metadata,
});

export async function addProgressEntry(
  actor: Actor,
  sessionId: string,
  input: unknown,
): Promise<ProgressEntryView> {
  requireTeacher(actor);
  const id = parseId(sessionId);
  const data = progressCreateSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const session = await tx.classSession.findUnique({
      where: { id },
      include: { attendance: true },
    });
    if (!session) throw new NotFoundError();
    if (session.attendance?.status !== 'PRESENT') {
      throw new ValidationError('Progress can only be recorded for a class the student attended');
    }

    const row = await tx.progressEntry.create({
      data: { sessionId: id, studentId: session.studentId, ...data },
    });
    await tx.auditEvent.create({
      data: audit(actor, 'progress.added', row.id, { category: row.category, status: row.status }),
    });
    return toEntryView(row);
  });
}

export async function updateProgressEntry(
  actor: Actor,
  entryId: string,
  input: unknown,
): Promise<ProgressEntryView> {
  requireTeacher(actor);
  const id = parseId(entryId);
  const data = progressUpdateSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.progressEntry.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError();

    const status = data.status ?? existing.status;
    const note = data.note === undefined ? existing.note : data.note;
    if (status === existing.status && note === existing.note) return toEntryView(existing);

    const row = await tx.progressEntry.update({ where: { id }, data: { status, note } });
    await tx.auditEvent.create({
      data: audit(actor, 'progress.updated', id, { from: existing.status, to: status }),
    });
    return toEntryView(row);
  });
}

export async function deleteProgressEntry(actor: Actor, entryId: string): Promise<void> {
  requireTeacher(actor);
  const id = parseId(entryId);

  await prisma.$transaction(async (tx) => {
    const existing = await tx.progressEntry.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError();
    await tx.progressEntry.delete({ where: { id } });
    await tx.auditEvent.create({
      data: audit(actor, 'progress.deleted', id, {
        category: existing.category,
        reference: describeEntry(existing),
        status: existing.status,
        sessionId: existing.sessionId,
      }),
    });
  });
}
