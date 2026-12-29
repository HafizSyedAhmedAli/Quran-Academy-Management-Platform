import { prisma } from '@/server/db/prisma';
import { isAuthorizedCron } from '@/server/http/cron-auth';
import { generateUpcomingSessions } from '@/server/schedules/generate';

// Called every few hours by the `cron` service in docker-compose.prod.yml (never through the proxy).
export async function POST(req: Request) {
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
