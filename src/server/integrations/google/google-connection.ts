import { prisma } from '@/server/db/prisma';
import {
  getGoogleConfig,
  getTokenEncryptionKey,
  type GoogleConfig,
} from '@/server/config/integrations';
import type { Actor } from '@/server/domain/access-policy';
import { ValidationError } from '@/server/domain/errors';
import { requireTeacher } from '@/server/students/shared';
import { decryptSecret, encryptSecret } from '../crypto/secret-box';
import { IntegrationError } from '../errors';

export const GOOGLE_SCOPE = 'https://www.googleapis.com/auth/calendar.events';

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  scope?: string;
  error?: string;
};

export function buildGoogleAuthUrl(config: GoogleConfig, state: string): string {
  const url = new URL(config.authUrl);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: GOOGLE_SCOPE,
    access_type: 'offline',
    prompt: 'consent', // makes Google return a refresh token every time
    state,
  }).toString();
  return url.toString();
}

async function tokenRequest(
  config: GoogleConfig,
  params: Record<string, string>,
  doFetch: typeof fetch,
) {
  let res: Response;
  try {
    res = await doFetch(config.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        ...params,
      }).toString(),
    });
  } catch {
    throw new IntegrationError('UNAVAILABLE', 'Could not reach Google. Try again in a moment.');
  }
  const body = (await res.json().catch(() => ({}))) as TokenResponse;
  return { res, body };
}

export async function completeGoogleOAuth(
  actor: Actor,
  code: string,
  deps: { config: GoogleConfig; key: Buffer; fetch?: typeof fetch },
): Promise<void> {
  requireTeacher(actor);
  const { res, body } = await tokenRequest(
    deps.config,
    { grant_type: 'authorization_code', code, redirect_uri: deps.config.redirectUri },
    deps.fetch ?? fetch,
  );
  if (!res.ok) {
    throw new IntegrationError(
      'REJECTED',
      'Google did not accept the authorization. Try connecting again.',
      body.error,
    );
  }
  if (!body.refresh_token) {
    throw new ValidationError(
      'Google did not return a long-lived token. Remove this app under your Google account permissions, then connect again.',
    );
  }
  if (!(body.scope ?? '').split(' ').includes(GOOGLE_SCOPE)) {
    throw new ValidationError(
      'Calendar access was not granted. Connect again and allow calendar access.',
    );
  }

  const refreshTokenCipher = encryptSecret(body.refresh_token, deps.key);
  await prisma.$transaction(async (tx) => {
    await tx.googleConnection.upsert({
      where: { userId: actor.userId },
      create: { userId: actor.userId, refreshTokenCipher, scope: body.scope ?? GOOGLE_SCOPE },
      update: { refreshTokenCipher, scope: body.scope ?? GOOGLE_SCOPE },
    });
    await tx.auditEvent.create({
      data: {
        actorId: actor.userId,
        action: 'google.connected',
        entity: 'GoogleConnection',
        entityId: actor.userId,
      },
    });
  });
}

export function createGoogleTokenService(deps: {
  config: GoogleConfig;
  key: Buffer;
  fetch?: typeof fetch;
}) {
  const doFetch = deps.fetch ?? fetch;
  return {
    async getAccessToken(userId: string): Promise<string> {
      const connection = await prisma.googleConnection.findUnique({ where: { userId } });
      if (!connection) {
        throw new IntegrationError(
          'NOT_CONNECTED',
          'Google is not connected. Connect it under Integrations, or paste a Meet link manually.',
        );
      }
      const refreshToken = decryptSecret(connection.refreshTokenCipher, deps.key);
      const { res, body } = await tokenRequest(
        deps.config,
        { grant_type: 'refresh_token', refresh_token: refreshToken },
        doFetch,
      );
      if (res.ok && body.access_token) return body.access_token;
      if (body.error === 'invalid_grant') {
        await prisma.googleConnection.deleteMany({ where: { userId } });
        throw new IntegrationError(
          'AUTH_REVOKED',
          'Google access expired or was revoked. Reconnect Google under Integrations.',
          'invalid_grant',
        );
      }
      if (res.status >= 500 || res.status === 429) {
        throw new IntegrationError(
          'UNAVAILABLE',
          'Google is temporarily unavailable. Try again in a moment.',
        );
      }
      throw new IntegrationError('REJECTED', 'Google rejected the token refresh.', body.error);
    },
    async forget(userId: string): Promise<void> {
      await prisma.googleConnection.deleteMany({ where: { userId } });
    },
  };
}

export async function disconnectGoogle(actor: Actor): Promise<void> {
  requireTeacher(actor);
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.googleConnection.deleteMany({ where: { userId: actor.userId } });
    if (count > 0) {
      await tx.auditEvent.create({
        data: {
          actorId: actor.userId,
          action: 'google.disconnected',
          entity: 'GoogleConnection',
          entityId: actor.userId,
        },
      });
    }
  });
}

export async function getGoogleStatus(
  actor: Actor,
  config: GoogleConfig | null = getGoogleConfig(),
): Promise<{ configured: boolean; connected: boolean }> {
  requireTeacher(actor);
  const connection = await prisma.googleConnection.findUnique({
    where: { userId: actor.userId },
    select: { id: true },
  });
  return { configured: config !== null, connected: connection !== null };
}

export { getTokenEncryptionKey };
