import { prisma } from '@/server/db/prisma';
import { isAuthorizedCron } from '@/server/http/cron-auth';
import { generateUpcomingSessions } from '@/server/schedules/generate';

// Called by Vercel Cron (GET, see vercel.json) or by the `cron` service in docker-compose.prod.yml
// (POST). Both send CRON_SECRET as a bearer token.
export const GET = handle;
export const POST = handle;

async function handle(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32) {
    return Response.json({ error: 'Not configured' }, { status: 503 });
  }
  if (!isAuthorizedCron(req.headers.get('authorization'), secret)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { created } = await generateUpcomingSessions(prisma);
  console.info(`[cron] session top-up created ${created} sessions`);
  return Response.json({ created });
}
