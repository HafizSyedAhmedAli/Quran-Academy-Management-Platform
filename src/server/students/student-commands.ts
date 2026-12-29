import { prisma } from '@/server/db/prisma';
import type { Actor } from '@/server/domain/access-policy';
import { NotFoundError, ValidationError } from '@/server/domain/errors';
import { fromDbDate, toDbDate } from '@/server/domain/local-date';
import { studentCreateSchema, studentUpdateSchema } from '@/server/domain/people-schemas';
import { todayOf, type Clock } from '@/server/schedules/shared';
import { parseId, requireTeacher, studentSelect } from './shared';
import type { StudentView } from './student-queries';

type AuditItem = { action: string; metadata?: Record<string, string> };
const auditRow = (actor: Actor, studentId: string, item: AuditItem) => ({
  actorId: actor.userId,
  action: item.action,
  entity: 'Student',
  entityId: studentId,
  ...(item.metadata ? { metadata: item.metadata } : {}),
});

type ProfileInput = {
  classLevel?: string | null;
  joinedOn?: string | null;
  dateOfBirth?: string | null;
};
type ProfileRow = { classLevel: string | null; joinedOn: Date | null; dateOfBirth: Date | null };

const toDate = (value: string | null) => (value === null ? null : toDbDate(value));

function profileData(data: ProfileInput) {
  return {
    ...(data.classLevel !== undefined ? { classLevel: data.classLevel } : {}),
    ...(data.joinedOn !== undefined ? { joinedOn: toDate(data.joinedOn) } : {}),
    ...(data.dateOfBirth !== undefined ? { dateOfBirth: toDate(data.dateOfBirth) } : {}),
  };
}

function changedProfileFields(existing: ProfileRow, data: ProfileInput): string[] {
  const day = (d: Date | null) => (d ? fromDbDate(d) : null);
  const changed: string[] = [];
  if (data.classLevel !== undefined && data.classLevel !== existing.classLevel)
    changed.push('classLevel');
  if (data.joinedOn !== undefined && data.joinedOn !== day(existing.joinedOn))
    changed.push('joinedOn');
  if (data.dateOfBirth !== undefined && data.dateOfBirth !== day(existing.dateOfBirth))
    changed.push('dateOfBirth');
  return changed;
}

function assertDateOfBirth(dateOfBirth: string | null | undefined, clock: Clock): void {
  if (dateOfBirth && dateOfBirth > todayOf(clock)) {
    throw new ValidationError('Date of birth cannot be in the future');
  }
}

export async function createStudent(
  actor: Actor,
  input: unknown,
  clock: Clock = {},
): Promise<StudentView> {
  requireTeacher(actor);
  const data = studentCreateSchema.parse(input);
  assertDateOfBirth(data.dateOfBirth, clock);
  return prisma.$transaction(async (tx) => {
    const student = await tx.student.create({
      data: { fullName: data.fullName, ...profileData(data) },
      select: studentSelect,
    });
    await tx.auditEvent.create({
      data: auditRow(actor, student.id, { action: 'student.created' }),
    });
    return student;
  });
}

export async function updateStudent(
  actor: Actor,
  studentId: string,
  input: unknown,
  clock: Clock = {},
): Promise<StudentView> {
  requireTeacher(actor);
  const id = parseId(studentId);
  const data = studentUpdateSchema.parse(input);
  assertDateOfBirth(data.dateOfBirth, clock);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.student.findUnique({
      where: { id },
      select: { ...studentSelect, classLevel: true, joinedOn: true, dateOfBirth: true },
    });
    if (!existing) throw new NotFoundError();

    const updated = await tx.student.update({
      where: { id },
      data: {
        ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...profileData(data),
      },
      select: studentSelect,
    });

    const events: AuditItem[] = [];
    if (data.fullName !== undefined && data.fullName !== existing.fullName) {
      events.push({ action: 'student.updated' });
    }
    if (data.isActive !== undefined && data.isActive !== existing.isActive) {
      events.push({ action: data.isActive ? 'student.reactivated' : 'student.deactivated' });
    }
    const fields = changedProfileFields(existing, data);
    if (fields.length > 0) {
      events.push({ action: 'student.profile_updated', metadata: { fields: fields.join(',') } });
    }
    if (events.length > 0) {
      await tx.auditEvent.createMany({ data: events.map((e) => auditRow(actor, id, e)) });
    }
    return updated;
  });
}

export async function linkParent(actor: Actor, studentId: string, parentId: string): Promise<void> {
  requireTeacher(actor);
  const sid = parseId(studentId);
  const pid = parseId(parentId);
  await prisma.$transaction(async (tx) => {
    const student = await tx.student.findUnique({ where: { id: sid }, select: { id: true } });
    if (!student) throw new NotFoundError();
    const parent = await tx.parent.findUnique({ where: { id: pid }, select: { id: true } });
    if (!parent) throw new NotFoundError();

    const existing = await tx.studentParent.findUnique({
      where: { studentId_parentId: { studentId: sid, parentId: pid } },
    });
    if (existing) return;
    await tx.studentParent.create({ data: { studentId: sid, parentId: pid } });
    await tx.auditEvent.create({ data: auditRow(actor, sid, { action: 'student.parent_linked' }) });
  });
}

export async function unlinkParent(
  actor: Actor,
  studentId: string,
  parentId: string,
): Promise<void> {
  requireTeacher(actor);
  const sid = parseId(studentId);
  const pid = parseId(parentId);
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.studentParent.deleteMany({
      where: { studentId: sid, parentId: pid },
    });
    if (count > 0) {
      await tx.auditEvent.create({
        data: auditRow(actor, sid, { action: 'student.parent_unlinked' }),
      });
    }
  });
}
