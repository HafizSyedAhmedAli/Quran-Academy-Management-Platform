import { NextResponse } from 'next/server';
import { finalizeReport } from '@/server/reports/report-commands';
import { authorize, errorResponse } from '@/server/http/route-helpers';

// export const runtime = 'nodejs';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await authorize(req);
  if ('response' in auth) return auth.response;
  try {
    const { id } = await ctx.params;
    return NextResponse.json(await finalizeReport(auth.actor, id));
  } catch (e) {
    return errorResponse(e);
  }
}
