import { NextResponse } from 'next/server';
import { createMeetLink, setManualMeetLink } from '@/server/meetings/meet-commands';
import { authorize, errorResponse, readJson } from '@/server/http/route-helpers';

type Ctx = { params: Promise<{ id: string }> };

// POST creates a Google Meet link for the class.
export async function POST(req: Request, ctx: Ctx) {
  const auth = await authorize(req);
  if ('response' in auth) return auth.response;
  try {
    const { id } = await ctx.params;
    return NextResponse.json(await createMeetLink(auth.actor, id), { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}

// PUT saves a manually pasted Meet link.
export async function PUT(req: Request, ctx: Ctx) {
  const auth = await authorize(req);
  if ('response' in auth) return auth.response;
  try {
    const { id } = await ctx.params;
    return NextResponse.json(await setManualMeetLink(auth.actor, id, await readJson(req)));
  } catch (e) {
    return errorResponse(e);
  }
}
