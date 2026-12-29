import { describe, it, expect, beforeEach } from 'vitest';
import { ZodError } from 'zod';
import { prisma } from '@/server/db/prisma';
import { ForbiddenError, ValidationError } from '@/server/domain/errors';
import { createStudent as addStudent, updateStudent } from '@/server/students/student-commands';
import { createParent as addParent, updateParent } from '@/server/students/parent-commands';
import { getStudentForActor } from '@/server/students/student-queries';
import { getStudentDetail } from '@/server/students/teacher-queries';
import {
  resetDb,
  createTeacher,
  createParent,
  createStudent,
  teacherActor,
  parentActor,
} from './helpers';

const clock = { now: new Date('2026-12-05T08:00:00Z') };
const PW = 'Sup3r#Secret-pw';
const profileEvents = () =>
  prisma.auditEvent.count({ where: { action: 'student.profile_updated' } });

describe('student profile', () => {
  beforeEach(resetDb);

  it('stores profile fields at creation and edits them later, auditing real changes only', async () => {
    const t = await createTeacher();
    const actor = teacherActor(t);
    const s = await addStudent(
      actor,
      { fullName: 'Ali', classLevel: ' Grade 5 ', joinedOn: '2026-09-01' },
      clock,
    );
    expect(await getStudentDetail(actor, s.id)).toMatchObject({
      classLevel: 'Grade 5',
      joinedOn: '2026-09-01',
      dateOfBirth: null,
    });
    expect(await profileEvents()).toBe(0);

    await updateStudent(actor, s.id, { dateOfBirth: '2015-03-02', classLevel: 'Grade 6' }, clock);
    expect(await getStudentDetail(actor, s.id)).toMatchObject({
      classLevel: 'Grade 6',
      dateOfBirth: '2015-03-02',
    });
    const events = await prisma.auditEvent.findMany({
      where: { action: 'student.profile_updated' },
    });
    expect(events).toHaveLength(1);
    expect(events[0]?.metadata).toEqual({ fields: 'classLevel,dateOfBirth' });

    await updateStudent(actor, s.id, { classLevel: 'Grade 6', dateOfBirth: '2015-03-02' }, clock); // no change
    expect(await profileEvents()).toBe(1);
  });

  it('clears a field when it is blanked', async () => {
    const t = await createTeacher();
    const actor = teacherActor(t);
    const s = await addStudent(actor, { fullName: 'Ali', classLevel: 'Grade 5' }, clock);
    await updateStudent(actor, s.id, { classLevel: '' }, clock);
    expect((await getStudentDetail(actor, s.id)).classLevel).toBeNull();
    await updateStudent(actor, s.id, { classLevel: '' }, clock); // already empty
    expect(await profileEvents()).toBe(1);
  });

  it('rejects a future date of birth, bad dates and over-long text, writing nothing', async () => {
    const t = await createTeacher();
    const actor = teacherActor(t);
    const s = await createStudent('Ali');
    await expect(
      updateStudent(actor, s.id, { dateOfBirth: '2026-12-06' }, clock),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      updateStudent(actor, s.id, { joinedOn: '2026-02-30' }, clock),
    ).rejects.toBeInstanceOf(ZodError);
    await expect(
      updateStudent(actor, s.id, { classLevel: 'x'.repeat(61) }, clock),
    ).rejects.toBeInstanceOf(ZodError);
    await expect(
      addStudent(actor, { fullName: 'Sara', dateOfBirth: '2030-01-01' }, clock),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(await prisma.student.count()).toBe(1);
    expect(await profileEvents()).toBe(0);
  });

  it('is teacher-only, and parents never see class level or date of birth', async () => {
    const a = await createParent('a@example.com');
    const s = await createStudent('Ali', [a.parent.id]);
    await prisma.student.update({
      where: { id: s.id },
      data: { classLevel: 'Grade 5', dateOfBirth: new Date('2015-03-02T00:00:00Z') },
    });
    const actor = parentActor(a.user, a.parent);
    await expect(
      updateStudent(actor, s.id, { classLevel: 'Hacked' }, clock),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const text = JSON.stringify(await getStudentForActor(actor, s.id));
    expect(text).not.toContain('Grade 5');
    expect(text).not.toContain('2015');
  });
});

describe('parent phone', () => {
  beforeEach(resetDb);

  it('stores a normalized phone, replaces or clears it on update, and rejects bad numbers', async () => {
    const t = await createTeacher();
    const actor = teacherActor(t);
    const p = await addParent(actor, {
      fullName: 'Ayesha',
      email: 'a@example.com',
      phone: ' +92 300 7654321 ',
      password: PW,
    });
    expect(p.phone).toBe('+923007654321');

    const updated = await updateParent(actor, p.id, {
      fullName: 'Ayesha',
      phone: '+92 301 1111111',
    });
    expect(updated.phone).toBe('+923011111111');
    expect((await updateParent(actor, p.id, { fullName: 'Ayesha' })).phone).toBeNull();

    await expect(
      addParent(actor, {
        fullName: 'B',
        email: 'b@example.com',
        phone: '0300 7654321',
        password: PW,
      }),
    ).rejects.toBeInstanceOf(ZodError);
  });
});

describe('profile constraints (PostgreSQL)', () => {
  beforeEach(resetDb);

  it('rejects a blank class level and an implausible date of birth', async () => {
    await expect(
      prisma.student.create({ data: { fullName: 'A', classLevel: '   ' } }),
    ).rejects.toThrow();
    await expect(
      prisma.student.create({ data: { fullName: 'A', classLevel: 'x'.repeat(61) } }),
    ).rejects.toThrow();
    await expect(
      prisma.student.create({
        data: { fullName: 'A', dateOfBirth: new Date('1899-12-31T00:00:00Z') },
      }),
    ).rejects.toThrow();
    await prisma.student.create({
      data: { fullName: 'A', classLevel: 'Grade 5', dateOfBirth: new Date('2015-03-02T00:00:00Z') },
    });
  });

  it('rejects phone and WhatsApp numbers that are not international', async () => {
    const { parent } = await createParent('a@example.com');
    for (const bad of ['abc', '0300 1234567', '+0123456789', '+12']) {
      await expect(
        prisma.parent.update({ where: { id: parent.id }, data: { phone: bad } }),
      ).rejects.toThrow();
      await expect(
        prisma.parent.update({ where: { id: parent.id }, data: { whatsappNumber: bad } }),
      ).rejects.toThrow();
    }
    await prisma.parent.update({
      where: { id: parent.id },
      data: { phone: '+923001234567', whatsappNumber: '+923001234567' },
    });
  });
});
