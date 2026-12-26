import { NextResponse } from 'next/server';
import { reloadProgressText } from '@/server/reports/report-commands';
import { authorize, errorResponse } from '@/server/http/route-helpers';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await authorize(req);
  if ('response' in auth) return auth.response;
  try {
    const { id } = await ctx.params;
    return NextResponse.json(await reloadProgressText(auth.actor, id));
  } catch (e) {
    return errorResponse(e);
  }
}
