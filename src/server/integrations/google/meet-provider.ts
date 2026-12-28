import { createHash } from 'node:crypto';
import { APP_TIMEZONE } from '@/shared/config/app';
import { IntegrationError } from '../errors';

export type MeetingRequest = { sessionId: string; title: string; startsAt: Date; endsAt: Date };
export type Meeting = { url: string; eventId: string; conferenceId: string | null };
export interface MeetProvider {
  createMeeting(request: MeetingRequest): Promise<Meeting>;
}

type GoogleEvent = {
  status?: string;
  hangoutLink?: string;
  conferenceData?: {
    conferenceId?: string;
    entryPoints?: { entryPointType?: string; uri?: string }[];
    createRequest?: { status?: { statusCode?: string } };
  };
};

const MEET_URL = /^https:\/\/meet\.google\.com\/[a-z0-9-]+/;

/**
 * Deterministic per class: base32hex characters only (a-v, 0-9), 5-1024 long. Used as both the
 * event id and the conference requestId, so a retry can never create a second meeting.
 */
export const meetEventId = (sessionId: string): string =>
  `qa${createHash('sha256').update(sessionId).digest('hex').slice(0, 40)}`;

export function createGoogleMeetProvider(deps: {
  apiBaseUrl: string;
  getAccessToken: () => Promise<string>;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  maxPolls?: number;
}): MeetProvider {
  const doFetch = deps.fetch ?? fetch;
  const sleep =
    deps.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const maxPolls = deps.maxPolls ?? 5;
  const eventsUrl = `${deps.apiBaseUrl}/calendar/v3/calendars/primary/events`;

  async function call(url: string, init: RequestInit, token: string): Promise<Response> {
    try {
      return await doFetch(url, {
        ...init,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      });
    } catch {
      throw new IntegrationError('UNAVAILABLE', 'Could not reach Google. Try again in a moment.');
    }
  }

  async function failFrom(res: Response): Promise<never> {
    const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    if (res.status === 401) {
      throw new IntegrationError(
        'AUTH_REVOKED',
        'Google access was revoked. Reconnect Google under Integrations.',
        '401',
      );
    }
    if (res.status === 429 || res.status >= 500) {
      throw new IntegrationError(
        'UNAVAILABLE',
        'Google is temporarily unavailable. Try again in a moment.',
        String(res.status),
      );
    }
    throw new IntegrationError(
      'REJECTED',
      `Google rejected the request: ${body.error?.message ?? res.status}`,
      String(res.status),
    );
  }

  async function getEvent(id: string, token: string): Promise<GoogleEvent> {
    const res = await call(`${eventsUrl}/${id}`, { method: 'GET' }, token);
    if (!res.ok) return failFrom(res);
    return (await res.json()) as GoogleEvent;
  }

  function readMeeting(event: GoogleEvent, eventId: string): Meeting | null {
    const url =
      event.hangoutLink ??
      event.conferenceData?.entryPoints?.find((p) => p.entryPointType === 'video')?.uri ??
      null;
    if (!url) return null;
    if (!MEET_URL.test(url)) {
      throw new IntegrationError('REJECTED', 'Google returned an unexpected meeting link.');
    }
    return { url, eventId, conferenceId: event.conferenceData?.conferenceId ?? null };
  }

  return {
    async createMeeting(request) {
      const token = await deps.getAccessToken();
      const id = meetEventId(request.sessionId);

      const res = await call(
        `${eventsUrl}?conferenceDataVersion=1`,
        {
          method: 'POST',
          body: JSON.stringify({
            id,
            summary: request.title,
            start: { dateTime: request.startsAt.toISOString(), timeZone: APP_TIMEZONE },
            end: { dateTime: request.endsAt.toISOString(), timeZone: APP_TIMEZONE },
            conferenceData: {
              createRequest: { requestId: id, conferenceSolutionKey: { type: 'hangoutsMeet' } },
            },
          }),
        },
        token,
      );

      let event: GoogleEvent;
      if (res.ok) event = (await res.json()) as GoogleEvent;
      else if (res.status === 409)
        event = await getEvent(id, token); // created by an earlier attempt
      else return failFrom(res);

      if (event.status === 'cancelled') {
        throw new IntegrationError(
          'REJECTED',
          'The Google Calendar event for this class was deleted. Paste a Meet link manually instead.',
        );
      }

      for (let polls = 0; ; polls++) {
        const meeting = readMeeting(event, id);
        if (meeting) return meeting;
        if (event.conferenceData?.createRequest?.status?.statusCode === 'failure') {
          throw new IntegrationError(
            'REJECTED',
            'Google could not create a Meet link for this class.',
          );
        }
        if (polls >= maxPolls) {
          throw new IntegrationError(
            'UNAVAILABLE',
            'Google is still creating the meeting. Try again in a moment.',
          );
        }
        await sleep(1000);
        event = await getEvent(id, token);
      }
    },
  };
}
