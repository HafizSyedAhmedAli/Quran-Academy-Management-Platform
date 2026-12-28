import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { timingSafeEqual } from 'node:crypto';
import { currentActor } from '@/server/auth/current-actor';
import { getGoogleConfig, getTokenEncryptionKey } from '@/server/config/integrations';
import { completeGoogleOAuth } from '@/server/integrations/google/google-connection';

const STATE_COOKIE = 'qa_google_state';

const sameState = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export async function GET(req: Request) {
  const back = (result: string) => {
    const res = NextResponse.redirect(new URL(`/teacher/integrations?google=${result}`, req.url));
    res.cookies.delete({ name: STATE_COOKIE, path: '/api/google' });
    return res;
  };

  const actor = await currentActor();
  if (!actor || actor.role !== 'TEACHER') return NextResponse.redirect(new URL('/login', req.url));

  const params = new URL(req.url).searchParams;
  const expected = (await cookies()).get(STATE_COOKIE)?.value;
  const state = params.get('state');
  const code = params.get('code');
  if (params.get('error') || !code || !state || !expected || !sameState(state, expected))
    return back('error');

  const config = getGoogleConfig();
  if (!config) return back('not-configured');
  try {
    await completeGoogleOAuth(actor, code, { config, key: getTokenEncryptionKey() });
  } catch {
    return back('error');
  }
  return back('connected');
}
