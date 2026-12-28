import { describe, it, expect, beforeEach, vi } from 'vitest';
import { prisma } from '@/server/db/prisma';
import { ForbiddenError, NotFoundError, ValidationError } from '@/server/domain/errors';
import { IntegrationError } from '@/server/integrations/errors';
import type { Meeting, MeetingRequest } from '@/server/integrations/google/meet-provider';
import { createMeetLink, setManualMeetLink, type MeetDeps } from '@/server/meetings/meet-commands';
import { listUpcomingSessionsForActor } from '@/server/schedules/schedule-queries';
import {
  resetDb,
  createTeacher,
  createParent,
  createStudent,
  createSchedule,
  createSession,
  teacherActor,
  parentActor,
} from './helpers';

const MISSING = '00000000-0000-4000-8000-000000000000';
const meeting: Meeting = {
  url: 'https://meet.google.com/abc-defg-hij',
  eventId: 'qaevent1',
  conferenceId: 'abc-defg-hij',
};
const countAudit = (action: string) => prisma.auditEvent.count({ where: { action } });

function makeDeps(impl: (req: MeetingRequest) => Promise<Meeting> = async () => meeting) {
  const createMeeting = vi.fn(impl);
  const forgetConnection = vi.fn(async () => {});
  const deps: MeetDeps = { provider: { createMeeting }, forgetConnection };
  return { deps, createMeeting, forgetConnection };
}

async function setup(date = '2026-11-25') {
  const t = await createTeacher();
  const s = await createStudent('Ali Khan');
  const sch = await createSchedule(s.id, { weekday: 3 });
  const session = await createSession(sch.id, s.id, date);
  return { t, s, sch, session, actor: teacherActor(t) };
}

describe('createMeetLink', () => {
  beforeEach(resetDb);

  it('creates a Google Meet link, stores it with its provider ids and audits it', async () => {
    const { actor, session } = await setup();
    const { deps, createMeeting } = makeDeps();
    const view = await createMeetLink(actor, session.id, deps);

    expect(view).toEqual({ url: meeting.url, provider: 'GOOGLE_MEET' });
    expect(createMeeting).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: session.id,
        title: 'Quran class - Ali Khan',
        startsAt: session.startsAt,
        endsAt: session.endsAt,
      }),
    );
    const row = await prisma.classSession.findUniqueOrThrow({ where: { id: session.id } });
    expect(row).toMatchObject({
      meetUrl: meeting.url,
      meetProvider: 'GOOGLE_MEET',
      meetEventId: 'qaevent1',
      meetConferenceId: 'abc-defg-hij',
    });
    expect(row.meetCreatedAt).not.toBeNull();
    expect(await countAudit('meet.created')).toBe(1);
  });

  it('is idempotent: a second request returns the existing link without calling Google again', async () => {
    const { actor, session } = await setup();
    const { deps, createMeeting } = makeDeps();
    await createMeetLink(actor, session.id, deps);
    expect(await createMeetLink(actor, session.id, deps)).toEqual({
      url: meeting.url,
      provider: 'GOOGLE_MEET',
    });
    expect(createMeeting).toHaveBeenCalledTimes(1);
  });

  it('can replace a manually saved link with a Google Meet link', async () => {
    const { actor, session } = await setup();
    await setManualMeetLink(actor, session.id, { url: 'https://meet.google.com/old-link-xyz' });
    expect(await createMeetLink(actor, session.id, makeDeps().deps)).toMatchObject({
      provider: 'GOOGLE_MEET',
    });
  });

  it('only creates links for classes that have not finished', async () => {
    const { actor, session } = await setup();
    const { deps, createMeeting } = makeDeps();
    for (const status of ['COMPLETED', 'CANCELLED'] as const) {
      await prisma.classSession.update({ where: { id: session.id }, data: { status } });
      await expect(createMeetLink(actor, session.id, deps)).rejects.toBeInstanceOf(ValidationError);
    }
    expect(createMeeting).not.toHaveBeenCalled();
  });

  it('stores nothing when Google fails, and forgets the connection when access was revoked', async () => {
    const { actor, session } = await setup();
    const unavailable = makeDeps(async () => {
      throw new IntegrationError('UNAVAILABLE', 'Google is temporarily unavailable.');
    });
    await expect(createMeetLink(actor, session.id, unavailable.deps)).rejects.toMatchObject({
      kind: 'UNAVAILABLE',
    });
    expect(unavailable.forgetConnection).not.toHaveBeenCalled();

    const revoked = makeDeps(async () => {
      throw new IntegrationError('AUTH_REVOKED', 'Google access was revoked.');
    });
    await expect(createMeetLink(actor, session.id, revoked.deps)).rejects.toMatchObject({
      kind: 'AUTH_REVOKED',
    });
    expect(revoked.forgetConnection).toHaveBeenCalledTimes(1);

    const row = await prisma.classSession.findUniqueOrThrow({ where: { id: session.id } });
    expect(row.meetUrl).toBeNull();
    expect(await countAudit('meet.created')).toBe(0);
  });

  it('forbids parents and rejects unknown classes', async () => {
    const { actor, session } = await setup();
    const p = await createParent('a@example.com');
    const { deps, createMeeting } = makeDeps();
    await expect(
      createMeetLink(parentActor(p.user, p.parent), session.id, deps),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(createMeetLink(actor, MISSING, deps)).rejects.toBeInstanceOf(NotFoundError);
    expect(createMeeting).not.toHaveBeenCalled();
  });
});

describe('setManualMeetLink', () => {
  beforeEach(resetDb);

  it('saves a manual Meet link and audits it', async () => {
    const { actor, session } = await setup();
    const view = await setManualMeetLink(actor, session.id, {
      url: ' https://meet.google.com/abc-defg-hij ',
    });
    expect(view).toEqual({ url: 'https://meet.google.com/abc-defg-hij', provider: 'MANUAL' });
    const row = await prisma.classSession.findUniqueOrThrow({ where: { id: session.id } });
    expect(row).toMatchObject({
      meetProvider: 'MANUAL',
      meetEventId: null,
      meetConferenceId: null,
    });
    expect(await countAudit('meet.manual_set')).toBe(1);
  });

  it('rejects anything that is not a Google Meet link, finished classes and parents', async () => {
    const { actor, session } = await setup();
    for (const url of [
      'http://meet.google.com/abc',
      'https://evil.example/x',
      'javascript:alert(1)',
    ]) {
      await expect(setManualMeetLink(actor, session.id, { url })).rejects.toThrow();
    }
    await prisma.classSession.update({ where: { id: session.id }, data: { status: 'COMPLETED' } });
    await expect(
      setManualMeetLink(actor, session.id, { url: 'https://meet.google.com/abc-defg-hij' }),
    ).rejects.toBeInstanceOf(ValidationError);

    const p = await createParent('a@example.com');
    await expect(
      setManualMeetLink(parentActor(p.user, p.parent), session.id, {
        url: 'https://meet.google.com/abc-defg-hij',
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe('meeting links stay teacher-only', () => {
  beforeEach(resetDb);

  it('never appear in what parents can see', async () => {
    const { actor, session, sch } = await setup('2026-11-25');
    const p = await createParent('a@example.com');
    const student = await prisma.student.findUniqueOrThrow({ where: { id: session.studentId } });
    await prisma.studentParent.create({ data: { studentId: student.id, parentId: p.parent.id } });
    expect(sch.id).toBeTruthy();

    await setManualMeetLink(actor, session.id, { url: 'https://meet.google.com/abc-defg-hij' });
    const list = await listUpcomingSessionsForActor(parentActor(p.user, p.parent), {
      now: new Date('2026-11-18T08:00:00Z'),
    });
    expect(list).toHaveLength(1);
    expect(JSON.stringify(list)).not.toContain('meet.google.com');
  });
});
