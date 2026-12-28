import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '@/server/db/prisma';
import type { GoogleConfig } from '@/server/config/integrations';
import { ForbiddenError, ValidationError } from '@/server/domain/errors';
import { fakeFetch, jsonResponse, networkFailure } from '@/server/integrations/fake-fetch';
import { decryptSecret } from '@/server/integrations/crypto/secret-box';
import {
  GOOGLE_SCOPE,
  buildGoogleAuthUrl,
  completeGoogleOAuth,
  createGoogleTokenService,
  disconnectGoogle,
  getGoogleStatus,
} from '@/server/integrations/google/google-connection';
import { resetDb, createTeacher, createParent, teacherActor, parentActor } from './helpers';

const key = Buffer.from('0123456789abcdef0123456789abcdef');
const config: GoogleConfig = {
  clientId: 'cid',
  clientSecret: 'csecret',
  redirectUri: 'http://localhost:3000/api/google/callback',
  authUrl: 'https://accounts.example/auth',
  tokenUrl: 'https://oauth.example/token',
  apiBaseUrl: 'https://api.example',
};
const form = (body: unknown) => new URLSearchParams(String(body));

describe('buildGoogleAuthUrl', () => {
  it('asks for offline access with the calendar scope and the anti-forgery state', () => {
    const url = new URL(buildGoogleAuthUrl(config, 'state123'));
    expect(url.origin + url.pathname).toBe('https://accounts.example/auth');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: 'cid',
      redirect_uri: config.redirectUri,
      response_type: 'code',
      scope: GOOGLE_SCOPE,
      access_type: 'offline',
      prompt: 'consent',
      state: 'state123',
    });
  });
});

describe('completeGoogleOAuth', () => {
  beforeEach(resetDb);

  it('exchanges the code and stores only an encrypted refresh token', async () => {
    const t = await createTeacher();
    const { fetch, calls } = fakeFetch(
      jsonResponse(200, {
        access_token: 'a',
        refresh_token: '1//the-refresh-token',
        scope: `openid ${GOOGLE_SCOPE}`,
      }),
    );
    await completeGoogleOAuth(teacherActor(t), 'auth-code', { config, key, fetch });

    expect(form(calls[0]?.body).get('grant_type')).toBe('authorization_code');
    expect(form(calls[0]?.body).get('code')).toBe('auth-code');
    expect(form(calls[0]?.body).get('redirect_uri')).toBe(config.redirectUri);

    const row = await prisma.googleConnection.findUniqueOrThrow({ where: { userId: t.id } });
    expect(row.refreshTokenCipher).not.toContain('the-refresh-token');
    expect(decryptSecret(row.refreshTokenCipher, key)).toBe('1//the-refresh-token');
    expect(await prisma.auditEvent.count({ where: { action: 'google.connected' } })).toBe(1);
    expect(await getGoogleStatus(teacherActor(t), config)).toEqual({
      configured: true,
      connected: true,
    });
  });

  it('replaces the token when reconnecting instead of adding a second connection', async () => {
    const t = await createTeacher();
    const grant = (token: string) =>
      jsonResponse(200, { refresh_token: token, scope: GOOGLE_SCOPE });
    await completeGoogleOAuth(teacherActor(t), 'c1', {
      config,
      key,
      fetch: fakeFetch(grant('one')).fetch,
    });
    await completeGoogleOAuth(teacherActor(t), 'c2', {
      config,
      key,
      fetch: fakeFetch(grant('two')).fetch,
    });
    const rows = await prisma.googleConnection.findMany();
    expect(rows).toHaveLength(1);
    expect(decryptSecret(rows[0]!.refreshTokenCipher, key)).toBe('two');
  });

  it('rejects a response without a refresh token, without the calendar scope, or with an error', async () => {
    const t = await createTeacher();
    const run = (r: () => Response | Promise<Response>) =>
      completeGoogleOAuth(teacherActor(t), 'c', { config, key, fetch: fakeFetch(r).fetch });
    await expect(
      run(jsonResponse(200, { access_token: 'a', scope: GOOGLE_SCOPE })),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      run(jsonResponse(200, { refresh_token: 'r', scope: 'openid' })),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(run(jsonResponse(400, { error: 'invalid_grant' }))).rejects.toMatchObject({
      kind: 'REJECTED',
    });
    await expect(run(networkFailure())).rejects.toMatchObject({ kind: 'UNAVAILABLE' });
    expect(await prisma.googleConnection.count()).toBe(0);
  });

  it('is teacher-only, and disconnecting removes the stored token', async () => {
    const t = await createTeacher();
    const p = await createParent('a@example.com');
    await expect(
      completeGoogleOAuth(parentActor(p.user, p.parent), 'c', {
        config,
        key,
        fetch: fakeFetch().fetch,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    await completeGoogleOAuth(teacherActor(t), 'c', {
      config,
      key,
      fetch: fakeFetch(jsonResponse(200, { refresh_token: 'r', scope: GOOGLE_SCOPE })).fetch,
    });
    await disconnectGoogle(teacherActor(t));
    expect(await prisma.googleConnection.count()).toBe(0);
    expect(await prisma.auditEvent.count({ where: { action: 'google.disconnected' } })).toBe(1);
    await expect(disconnectGoogle(parentActor(p.user, p.parent))).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });
});

describe('createGoogleTokenService', () => {
  beforeEach(resetDb);

  async function connect(userId: string) {
    await completeGoogleOAuth({ userId, role: 'TEACHER' }, 'c', {
      config,
      key,
      fetch: fakeFetch(jsonResponse(200, { refresh_token: 'refresh-1', scope: GOOGLE_SCOPE }))
        .fetch,
    });
  }

  it('exchanges the stored refresh token for a short-lived access token', async () => {
    const t = await createTeacher();
    await connect(t.id);
    const { fetch, calls } = fakeFetch(
      jsonResponse(200, { access_token: 'access-1', expires_in: 3599 }),
    );
    expect(await createGoogleTokenService({ config, key, fetch }).getAccessToken(t.id)).toBe(
      'access-1',
    );
    const body = form(calls[0]?.body);
    expect(body.get('grant_type')).toBe('refresh_token');
    expect(body.get('refresh_token')).toBe('refresh-1');
    expect(body.get('client_id')).toBe('cid');
  });

  it('asks to connect when there is no connection', async () => {
    const t = await createTeacher();
    await expect(
      createGoogleTokenService({ config, key, fetch: fakeFetch().fetch }).getAccessToken(t.id),
    ).rejects.toMatchObject({ kind: 'NOT_CONNECTED' });
  });

  it('removes the connection when Google says the grant is revoked or expired', async () => {
    const t = await createTeacher();
    await connect(t.id);
    const service = createGoogleTokenService({
      config,
      key,
      fetch: fakeFetch(jsonResponse(400, { error: 'invalid_grant' })).fetch,
    });
    await expect(service.getAccessToken(t.id)).rejects.toMatchObject({ kind: 'AUTH_REVOKED' });
    expect(await prisma.googleConnection.count()).toBe(0);
  });

  it('keeps the connection when Google is temporarily unavailable', async () => {
    const t = await createTeacher();
    await connect(t.id);
    const service = createGoogleTokenService({
      config,
      key,
      fetch: fakeFetch(jsonResponse(503, {})).fetch,
    });
    await expect(service.getAccessToken(t.id)).rejects.toMatchObject({ kind: 'UNAVAILABLE' });
    expect(await prisma.googleConnection.count()).toBe(1);
  });
});
