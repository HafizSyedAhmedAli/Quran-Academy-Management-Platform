import { NextResponse } from 'next/server';
import { disconnectGoogle } from '@/server/integrations/google/google-connection';
import { authorize, errorResponse } from '@/server/http/route-helpers';

export async function POST(req: Request) {
  const auth = await authorize(req);
  if ('response' in auth) return auth.response;
  try {
    await disconnectGoogle(auth.actor);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
