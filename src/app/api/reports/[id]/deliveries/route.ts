import { NextResponse } from 'next/server';
import { sendReportViaWhatsapp } from '@/server/deliveries/report-delivery-commands';
import { authorize, errorResponse, readJson } from '@/server/http/route-helpers';

// export const runtime = 'nodejs';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await authorize(req);
  if ('response' in auth) return auth.response;
  try {
    const { id } = await ctx.params;
    return NextResponse.json(await sendReportViaWhatsapp(auth.actor, id, await readJson(req)), {
      status: 201,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
