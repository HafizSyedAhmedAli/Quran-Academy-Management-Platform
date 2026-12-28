import { describe, it, expect, vi } from 'vitest';
import { fakeFetch, jsonResponse, networkFailure } from '../fake-fetch';
import { createGoogleMeetProvider, meetEventId } from './meet-provider';

const request = {
  sessionId: '11111111-1111-4111-8111-111111111111',
  title: 'Quran class - Ali Khan',
  startsAt: new Date('2026-11-18T14:00:00Z'),
  endsAt: new Date('2026-11-18T14:30:00Z'),
};
const API = 'https://api.example';
const eventsUrl = `${API}/calendar/v3/calendars/primary/events`;
const success = (id = meetEventId(request.sessionId)) => ({
  id,
  status: 'confirmed',
  hangoutLink: 'https://meet.google.com/abc-defg-hij',
  conferenceData: {
    conferenceId: 'abc-defg-hij',
    createRequest: { status: { statusCode: 'success' } },
  },
});
const pending = (id = meetEventId(request.sessionId)) => ({
  id,
  status: 'confirmed',
  conferenceData: { createRequest: { status: { statusCode: 'pending' } } },
});

function provider(fetchImpl: typeof fetch, extra: { maxPolls?: number } = {}) {
  const sleep = vi.fn(async () => {});
  return {
    sleep,
    meet: createGoogleMeetProvider({
      apiBaseUrl: API,
      getAccessToken: async () => 'access-token',
      fetch: fetchImpl,
      sleep,
      ...extra,
    }),
  };
}

describe('meetEventId', () => {
  it('is stable per class, different between classes, and valid for the Calendar API', () => {
    const id = meetEventId(request.sessionId);
    expect(id).toBe(meetEventId(request.sessionId));
    expect(id).not.toBe(meetEventId('22222222-2222-4222-8222-222222222222'));
    expect(id).toMatch(/^[a-v0-9]{5,1024}$/);
  });
});

describe('createGoogleMeetProvider', () => {
  it('creates an event with a Meet conference request keyed by the class and returns the link', async () => {
    const { fetch, calls } = fakeFetch(jsonResponse(200, success()));
    const meeting = await provider(fetch).meet.createMeeting(request);

    expect(meeting).toEqual({
      url: 'https://meet.google.com/abc-defg-hij',
      eventId: meetEventId(request.sessionId),
      conferenceId: 'abc-defg-hij',
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${eventsUrl}?conferenceDataVersion=1`);
    expect(calls[0]?.method).toBe('POST');
    expect(calls[0]?.headers.Authorization).toBe('Bearer access-token');
    const body = JSON.parse(String(calls[0]?.body));
    expect(body).toMatchObject({
      id: meetEventId(request.sessionId),
      summary: 'Quran class - Ali Khan',
      start: { dateTime: '2026-11-18T14:00:00.000Z', timeZone: 'Asia/Karachi' },
      end: { dateTime: '2026-11-18T14:30:00.000Z', timeZone: 'Asia/Karachi' },
      conferenceData: {
        createRequest: {
          requestId: meetEventId(request.sessionId),
          conferenceSolutionKey: { type: 'hangoutsMeet' },
        },
      },
    });
    expect(body.attendees).toBeUndefined();
  });

  it('treats "already exists" as success by fetching the earlier event (safe retries)', async () => {
    const id = meetEventId(request.sessionId);
    const { fetch, calls } = fakeFetch(
      jsonResponse(409, { error: { message: 'identifier already exists' } }),
      jsonResponse(200, success()),
    );
    const meeting = await provider(fetch).meet.createMeeting(request);
    expect(meeting.url).toBe('https://meet.google.com/abc-defg-hij');
    expect(calls[1]?.method).toBe('GET');
    expect(calls[1]?.url).toBe(`${eventsUrl}/${id}`);
  });

  it('refuses an event that was deleted in Google Calendar', async () => {
    const { fetch } = fakeFetch(
      jsonResponse(409, {}),
      jsonResponse(200, { id: 'x', status: 'cancelled' }),
    );
    await expect(provider(fetch).meet.createMeeting(request)).rejects.toMatchObject({
      kind: 'REJECTED',
    });
  });

  it('polls while Google is still creating the conference', async () => {
    const { fetch, calls } = fakeFetch(
      jsonResponse(200, pending()),
      jsonResponse(200, pending()),
      jsonResponse(200, success()),
    );
    const { meet, sleep } = provider(fetch);
    expect((await meet.createMeeting(request)).url).toContain('meet.google.com');
    expect(calls.map((c) => c.method)).toEqual(['POST', 'GET', 'GET']);
    expect(sleep).toHaveBeenCalledTimes(2);
  });

  it('gives up with a retryable error if it stays pending', async () => {
    const { fetch } = fakeFetch(
      jsonResponse(200, pending()),
      jsonResponse(200, pending()),
      jsonResponse(200, pending()),
    );
    await expect(
      provider(fetch, { maxPolls: 2 }).meet.createMeeting(request),
    ).rejects.toMatchObject({ kind: 'UNAVAILABLE' });
  });

  it('reports a failed conference request', async () => {
    const failure = {
      id: 'x',
      status: 'confirmed',
      conferenceData: { createRequest: { status: { statusCode: 'failure' } } },
    };
    const { fetch } = fakeFetch(jsonResponse(200, failure));
    await expect(provider(fetch).meet.createMeeting(request)).rejects.toMatchObject({
      kind: 'REJECTED',
    });
  });

  it('maps HTTP and network failures to clear error kinds', async () => {
    const run = (responder: () => Response | Promise<Response>) =>
      provider(fakeFetch(responder).fetch).meet.createMeeting(request);
    await expect(
      run(jsonResponse(401, { error: { message: 'Invalid Credentials' } })),
    ).rejects.toMatchObject({ kind: 'AUTH_REVOKED' });
    await expect(
      run(jsonResponse(403, { error: { message: 'Calendar API has not been used' } })),
    ).rejects.toMatchObject({
      kind: 'REJECTED',
      message: expect.stringContaining('Calendar API has not been used'),
    });
    await expect(run(jsonResponse(429, {}))).rejects.toMatchObject({ kind: 'UNAVAILABLE' });
    await expect(run(jsonResponse(503, {}))).rejects.toMatchObject({ kind: 'UNAVAILABLE' });
    await expect(run(networkFailure())).rejects.toMatchObject({ kind: 'UNAVAILABLE' });
  });

  it('never accepts a link that is not a Google Meet link', async () => {
    const { fetch } = fakeFetch(
      jsonResponse(200, { ...success(), hangoutLink: 'https://evil.example/abc' }),
    );
    await expect(provider(fetch).meet.createMeeting(request)).rejects.toMatchObject({
      kind: 'REJECTED',
    });
  });
});
