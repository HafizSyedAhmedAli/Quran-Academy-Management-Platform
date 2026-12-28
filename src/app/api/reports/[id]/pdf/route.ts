import { NextResponse } from 'next/server';
import { currentActor } from '@/server/auth/current-actor';
import { getReportPdf } from '@/server/reports/report-queries';
import { errorResponse } from '@/server/http/route-helpers';

// export const runtime = 'nodejs';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const actor = await currentActor();
  if (!actor) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const { id } = await ctx.params;
    const { bytes, filename } = await getReportPdf(actor, id);
    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
