import { prisma } from '@/server/db/prisma';
import { getGoogleConfig, getTokenEncryptionKey } from '@/server/config/integrations';
import type { Actor } from '@/server/domain/access-policy';
import { NotFoundError, ValidationError } from '@/server/domain/errors';
import { manualMeetLinkSchema } from '@/server/domain/integration-schemas';
import { IntegrationError } from '@/server/integrations/errors';
import { createGoogleTokenService } from '@/server/integrations/google/google-connection';
import {
  createGoogleMeetProvider,
  type MeetProvider,
} from '@/server/integrations/google/meet-provider';
import type { Clock } from '@/server/schedules/shared';
import { parseId, requireTeacher } from '@/server/students/shared';

export type MeetView = { url: string; provider: 'GOOGLE_MEET' | 'MANUAL' };
export type MeetDeps = { provider: MeetProvider; forgetConnection: () => Promise<void> };

export function defaultMeetDeps(userId: string): MeetDeps {
  const config = getGoogleConfig();
  if (!config) {
    throw new IntegrationError(
      'NOT_CONFIGURED',
      'Google is not configured on this server. Paste a Meet link manually.',
    );
  }
  const tokens = createGoogleTokenService({ config, key: getTokenEncryptionKey() });
  return {
    provider: createGoogleMeetProvider({
      apiBaseUrl: config.apiBaseUrl,
      getAccessToken: () => tokens.getAccessToken(userId),
    }),
    forgetConnection: () => tokens.forget(userId),
  };
}

async function loadOpenSession(id: string) {
  const session = await prisma.classSession.findUnique({
    where: { id },
    include: { schedule: { select: { student: { select: { fullName: true } } } } },
  });
  if (!session) throw new NotFoundError();
  if (session.status !== 'SCHEDULED' && session.status !== 'IN_PROGRESS') {
    throw new ValidationError('A meeting link can only be added to a class that has not finished');
  }
  return session;
}

export async function createMeetLink(
  actor: Actor,
  sessionId: string,
  deps?: MeetDeps,
): Promise<MeetView> {
  requireTeacher(actor);
  const id = parseId(sessionId);
  const session = await loadOpenSession(id);

  if (session.meetUrl && session.meetProvider === 'GOOGLE_MEET') {
    return { url: session.meetUrl, provider: 'GOOGLE_MEET' };
  }

  const d = deps ?? defaultMeetDeps(actor.userId);
  let meeting;
  try {
    meeting = await d.provider.createMeeting({
      sessionId: id,
      title: `Quran class - ${session.schedule.student.fullName}`,
      startsAt: session.startsAt,
      endsAt: session.endsAt,
    });
  } catch (e) {
    if (e instanceof IntegrationError && e.kind === 'AUTH_REVOKED') await d.forgetConnection();
    throw e;
  }

  await prisma.$transaction(async (tx) => {
    await tx.classSession.update({
      where: { id },
      data: {
        meetUrl: meeting.url,
        meetProvider: 'GOOGLE_MEET',
        meetEventId: meeting.eventId,
        meetConferenceId: meeting.conferenceId,
        meetCreatedAt: new Date(),
      },
    });
    await tx.auditEvent.create({
      data: {
        actorId: actor.userId,
        action: 'meet.created',
        entity: 'ClassSession',
        entityId: id,
        metadata: { provider: 'GOOGLE_MEET' },
      },
    });
  });
  return { url: meeting.url, provider: 'GOOGLE_MEET' };
}

export async function setManualMeetLink(
  actor: Actor,
  sessionId: string,
  input: unknown,
  clock: Clock = {},
): Promise<MeetView> {
  requireTeacher(actor);
  const id = parseId(sessionId);
  const { url } = manualMeetLinkSchema.parse(input);
  await loadOpenSession(id);

  await prisma.$transaction(async (tx) => {
    await tx.classSession.update({
      where: { id },
      data: {
        meetUrl: url,
        meetProvider: 'MANUAL',
        meetEventId: null,
        meetConferenceId: null,
        meetCreatedAt: clock.now ?? new Date(),
      },
    });
    await tx.auditEvent.create({
      data: {
        actorId: actor.userId,
        action: 'meet.manual_set',
        entity: 'ClassSession',
        entityId: id,
        metadata: { provider: 'MANUAL' },
      },
    });
  });
  return { url, provider: 'MANUAL' };
}
