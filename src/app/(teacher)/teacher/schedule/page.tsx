import { requireActor } from '@/server/auth/current-actor';
import { listOpenSessions } from '@/server/classes/class-queries';
import { ensureUpcomingSessions } from '@/server/schedules/schedule-commands';
import { listUpcomingSessionsForActor } from '@/server/schedules/schedule-queries';
import { SessionList } from '@/entities/session';
import { APP_TIMEZONE } from '@/shared/config/app';
import { TeacherPage, panel } from '../../_components/teacher-page';

export default async function ClassesPage() {
  const actor = await requireActor('TEACHER');
  await ensureUpcomingSessions(actor); // idempotent: tops up the next 4 weeks
  const [open, upcoming] = await Promise.all([
    listOpenSessions(actor),
    listUpcomingSessionsForActor(actor),
  ]);
  return (
    <TeacherPage
      active="/teacher/schedule"
      title="Upcoming"
      accent="Classes"
      intro={`Next 4 weeks, times in ${APP_TIMEZONE}.`}
    >
      {open.length > 0 && (
        <section className={`rise ${panel} space-y-3`}>
          <h2 className="text-xl font-semibold">Needs attention</h2>
          <p className="text-sm text-gray-600">
            Running or finished classes with no attendance recorded.
          </p>
          <SessionList sessions={open} hrefBase="/teacher/classes" testId="open-session-item" />
        </section>
      )}

      <section className={`rise ${panel} space-y-3`}>
        <h2 className="text-xl font-semibold">Upcoming</h2>
        <SessionList sessions={upcoming} hrefBase="/teacher/classes" />
      </section>
    </TeacherPage>
  );
}
