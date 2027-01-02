import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { changePassword } from '@/server/auth/account-commands';
import { SESSION_COOKIE } from '@/server/auth/cookie';
import { ValidationError } from '@/server/domain/errors';
import { createSharedRateLimiter } from '@/server/integrations/rate-limit';
import { authorize, errorResponse, readJson } from '@/server/http/route-helpers';

// Guessing the current password from a stolen session must not be possible.
const limiter = createSharedRateLimiter({ max: 5, windowMs: 15 * 60 * 1000 });

export async function POST(req: Request) {
  const auth = await authorize(req);
  if ('response' in auth) return auth.response;

  const key = `password:${auth.actor.userId}`;
  if (await limiter.isBlocked(key)) {
    return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
  }
  try {
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    await changePassword(auth.actor, await readJson(req), token);
    await limiter.reset(key);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof ValidationError) await limiter.recordFailure(key); // wrong current password
    return errorResponse(e);
  }
}
