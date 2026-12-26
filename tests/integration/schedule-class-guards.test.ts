import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '@/server/db/prisma';
import { ValidationError } from '@/server/domain/errors';
import { addScheduleException, changeSchedule } from '@/server/schedules/schedule-commands';
import {
  resetDb,
  createTeacher,
  createStudent,
  createSchedule,
  createSession,
  teacherActor,
} from './helpers';

const clock = { now: new Date('2026-11-18T08:00:00Z') };

describe('schedule edits never collide with classes that already happened', () => {
  beforeEach(resetDb);

  it('refuses a schedule change when a started or recorded class exists on or after the change date', async () => {
    const t = await createTeacher();
    const s = await createStudent('Ali');
    const old = await createSchedule(s.id, { weekday: 1, effectiveFrom: '2026-11-02' });
    const handled = await createSession(old.id, s.id, '2026-11-30');
    await prisma.classSession.update({ where: { id: handled.id }, data: { status: 'CANCELLED' } });
    const change = (effectiveFrom: string) => ({
      weekday: 1,
      startTime: '20:00',
      durationMinutes: 30,
      effectiveFrom,
    });

    await expect(
      changeSchedule(teacherActor(t), old.id, change('2026-11-30'), clock),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(
      (await prisma.classSchedule.findUniqueOrThrow({ where: { id: old.id } })).effectiveTo,
    ).toBeNull();
    expect(await prisma.classSchedule.count()).toBe(1);

    await changeSchedule(teacherActor(t), old.id, change('2026-12-07'), clock); // later date is fine
    expect(await prisma.classSchedule.count()).toBe(2);
  });

  it('refuses to skip a date whose class was already started or recorded', async () => {
    const t = await createTeacher();
    const s = await createStudent('Ali');
    const sch = await createSchedule(s.id, { weekday: 3, effectiveFrom: '2026-11-02' });
    const session = await createSession(sch.id, s.id, '2026-11-25');
    await prisma.classSession.update({ where: { id: session.id }, data: { status: 'COMPLETED' } });

    await expect(
      addScheduleException(teacherActor(t), sch.id, { localDate: '2026-11-25' }, clock),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(await prisma.classScheduleException.count()).toBe(0);
  });
});
