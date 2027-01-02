import Link from 'next/link';
import { requireActor } from '@/server/auth/current-actor';
import { listOpenSessions } from '@/server/classes/class-queries';
import { ensureUpcomingSessions } from '@/server/schedules/schedule-commands';
import { listUpcomingSessionsForActor } from '@/server/schedules/schedule-queries';
import { formatSessionStart } from '@/entities/session';
import { APP_TIMEZONE } from '@/shared/config/app';
import { SiteShell } from '../../../_site/site-shell';
import { Icon } from '../../_components/teacher-page';

const PATHS = {
  back: 'M20 12H4M10 6l-6 6 6 6',
  calendar: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h1M12 14h1M16 14h1M8 17h1M12 17h1',
  people:
    'M9 5a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7ZM3 20c0-7 12-7 12 0zM16 6a3 3 0 0 1 0 6M17 15c3 0 4 2 4 5h-3',
  video: 'M3 7h11v10H3zM14 11l7-4v10l-7-4',
};

type Row = {
  id: string;
  studentName: string;
  startsAt: Date;
  status?: string;
  meetUrl?: string | null;
};

const meetButton =
  'relative z-10 flex items-center gap-2 rounded-full border border-emerald-400/60 bg-emerald-700/40 px-4 py-1.5 text-sm font-medium whitespace-nowrap transition hover:bg-emerald-600/60';

function Sessions({
  title,
  note,
  sessions,
  testId,
}: {
  title: string;
  note?: string;
  sessions: Row[];
  testId: string;
}) {
  return (
    <section className="rise space-y-2 rounded-3xl border border-emerald-300/70 bg-gradient-to-br from-[#125c3a]/90 via-[#06392a]/90 to-[#0b4a31]/90 p-4 shadow-2xl [animation-delay:150ms] sm:p-6">
      <h2 className="flex items-center gap-4 px-2 text-2xl font-bold">
        <Icon d={PATHS.calendar} className="size-9 text-[#e6c158]" /> {title}
      </h2>
      {note && <p className="px-2 text-sm text-white/75">{note}</p>}
      {sessions.length === 0 ? (
        <p className="px-2 py-3">No upcoming classes.</p>
      ) : (
        <ul className="space-y-1.5">
          {sessions.map((s) => {
            const classHref = `/teacher/classes/${s.id}`;
            return (
              <li
                key={s.id}
                data-testid={testId}
                className="relative flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-emerald-400/20 bg-black/15 px-4 py-2 transition hover:border-emerald-400/60"
              >
                <span className="flex size-14 items-center justify-center rounded-full bg-emerald-700/60 text-emerald-300">
                  <Icon d={PATHS.people} className="size-8" />
                </span>
                {/* The stretched link makes the whole row open the class. */}
                <Link
                  href={classHref}
                  className="min-w-0 flex-1 text-lg font-bold after:absolute after:inset-0 md:w-56 md:flex-none md:border-r md:border-white/25"
                >
                  {s.studentName}
                </Link>
                <span className="flex w-full items-center gap-3 text-lg md:w-auto md:flex-1">
                  <Icon d={PATHS.calendar} />
                  {formatSessionStart(s.startsAt)}
                  {s.status ? ` · ${s.status}` : ''}
                </span>
                {s.meetUrl ? (
                  <a href={s.meetUrl} target="_blank" rel="noreferrer" className={meetButton}>
                    <Icon d={PATHS.video} className="size-5" /> Google Meet
                  </a>
                ) : (
                  <Link
                    href={classHref}
                    title="No link yet. Open the class to create one."
                    className={`${meetButton} opacity-60`}
                  >
                    <Icon d={PATHS.video} className="size-5" /> Add Meet link
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default async function ClassesPage() {
  const actor = await requireActor('TEACHER');
  await ensureUpcomingSessions(actor); // idempotent: tops up the next 4 weeks
  const [open, upcoming] = await Promise.all([
    listOpenSessions(actor),
    listUpcomingSessionsForActor(actor),
  ]);
  return (
    <SiteShell>
      <div className="relative z-10 w-full self-start">
        <div className="space-y-6 lg:ml-[23%] lg:w-[68%] lg:max-w-[1200px]">
          <header className="rise space-y-3">
            <Link
              href="/teacher"
              className="flex w-fit items-center gap-3 font-semibold text-[#e6c158] hover:underline"
            >
              <Icon d={PATHS.back} className="size-5" /> Back to Dashboard
            </Link>
            <div className="flex items-center gap-5">
              <Icon d={PATHS.calendar} className="size-16 text-[#e6c158]" />
              <div>
                <h1 className="font-serif text-4xl font-bold sm:text-5xl">
                  Upcoming <em className="text-[#e6c158]">classes</em>
                </h1>
                <p className="mt-1 text-lg text-white/85">Next 4 weeks, times in {APP_TIMEZONE}.</p>
              </div>
            </div>
          </header>

          {open.length > 0 && (
            <Sessions
              title="Needs attention"
              note="Running or finished classes with no attendance recorded."
              sessions={open}
              testId="open-session-item"
            />
          )}
          <Sessions title="Upcoming" sessions={upcoming} testId="session-item" />
        </div>
      </div>
    </SiteShell>
  );
}
