import Link from 'next/link';
import { requireActor } from '@/server/auth/current-actor';
import { listOpenSessions } from '@/server/classes/class-queries';
import { ensureUpcomingSessions } from '@/server/schedules/schedule-commands';
import { listUpcomingSessionsForActor } from '@/server/schedules/schedule-queries';
import { SessionList } from '@/entities/session';
import { APP_TIMEZONE } from '@/shared/config/app';

export default async function ClassesPage() {
  const actor = await requireActor('TEACHER');
  await ensureUpcomingSessions(actor); // idempotent: tops up the next 4 weeks
  const [open, upcoming] = await Promise.all([
    listOpenSessions(actor),
    listUpcomingSessionsForActor(actor),
  ]);
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <Link className="underline" href="/teacher">
        ← Dashboard
      </Link>
      <h1 className="text-2xl font-semibold">Upcoming classes</h1>
      <p className="text-sm text-gray-600">Next 4 weeks, times in {APP_TIMEZONE}.</p>

      {open.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Needs attention</h2>
          <p className="text-sm text-gray-600">
            Running or finished classes with no attendance recorded.
          </p>
          <SessionList sessions={open} hrefBase="/teacher/classes" testId="open-session-item" />
        </section>
      )}

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Upcoming</h2>
        <SessionList sessions={upcoming} hrefBase="/teacher/classes" />
      </section>
    </main>
  );
}
