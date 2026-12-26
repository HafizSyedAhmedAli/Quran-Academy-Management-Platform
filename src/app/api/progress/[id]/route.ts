import { NextResponse } from 'next/server';
import { deleteProgressEntry, updateProgressEntry } from '@/server/progress/progress-commands';
import { authorize, errorResponse, readJson } from '@/server/http/route-helpers';

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const auth = await authorize(req);
  if ('response' in auth) return auth.response;
  try {
    const { id } = await ctx.params;
    return NextResponse.json(await updateProgressEntry(auth.actor, id, await readJson(req)));
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: Request, ctx: Ctx) {
  const auth = await authorize(req);
  if ('response' in auth) return auth.response;
  try {
    const { id } = await ctx.params;
    await deleteProgressEntry(auth.actor, id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
