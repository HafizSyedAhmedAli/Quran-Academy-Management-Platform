import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { currentActor } from '@/server/auth/current-actor';
import { getGoogleConfig } from '@/server/config/integrations';
import { buildGoogleAuthUrl } from '@/server/integrations/google/google-connection';

export const STATE_COOKIE = 'qa_google_state';

export async function GET(req: Request) {
  const actor = await currentActor();
  if (!actor || actor.role !== 'TEACHER') return NextResponse.redirect(new URL('/login', req.url));

  const config = getGoogleConfig();
  if (!config)
    return NextResponse.redirect(new URL('/teacher/integrations?google=not-configured', req.url));

  const state = randomBytes(24).toString('base64url');
  const res = NextResponse.redirect(buildGoogleAuthUrl(config, state));
  res.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/google',
    maxAge: 600,
  });
  return res;
}
