import Link from 'next/link';
import { requireActor } from '@/server/auth/current-actor';
import { listStudentsForActor } from '@/server/students/student-queries';
import { listUpcomingSessionsForActor } from '@/server/schedules/schedule-queries';
import { SessionList } from '@/entities/session';
import { LogoutButton } from '@/features/authentication';
import { APP_TIMEZONE } from '@/shared/config/app';
import { SiteShell } from '../../_site/site-shell';

function Icon({ d, className = 'size-6' }: { d: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

const PERSON = 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM5 20c0-4 3-6 7-6s7 2 7 6';
const CHILDREN =
  'M7 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM17 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM2 20v-3c0-6 10-6 10 0v3M12 20v-3c0-6 10-6 10 0v3';
const CALENDAR = 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h1M12 14h1M16 14h1M8 17h1M12 17h1';

export default async function ParentHome() {
  const actor = await requireActor('PARENT');
  const [students, sessions] = await Promise.all([
    listStudentsForActor(actor),
    listUpcomingSessionsForActor(actor),
  ]);
  return (
    <SiteShell>
      <div className="rise relative z-10 w-full max-w-3xl space-y-5 rounded-3xl border border-emerald-400/50 bg-gradient-to-br from-[#0a3f2a] via-[#052d1f] to-[#073a27] p-6 shadow-2xl sm:p-12">
        <h1 className="flex items-center gap-4 border-b border-[#e6c158]/40 pb-4 font-serif text-4xl font-bold sm:text-5xl">
          <Icon d={CHILDREN} className="size-16 text-[#e6c158]" />
          <span>
            My <em className="text-[#e6c158]">Children</em>
          </span>
        </h1>

        {students.length === 0 ? (
          <p>No students yet.</p>
        ) : (
          <ul className="space-y-3">
            {students.map((s) => (
              <li key={s.id} data-testid="student-item">
                <Link
                  href={`/parent/students/${s.id}`}
                  className="flex items-center gap-5 rounded-2xl border border-emerald-200/30 bg-black/10 p-5 transition hover:-translate-y-0.5 hover:border-emerald-300"
                >
                  <span className="rounded-full bg-emerald-800/60 p-4 text-emerald-300">
                    <Icon d={PERSON} className="size-12" />
                  </span>
                  <span className="flex-1 text-2xl font-semibold">{s.fullName}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <section className="space-y-3">
          <h2 className="flex items-center gap-4 text-2xl font-semibold">
            <Icon d={CALENDAR} className="size-8 text-[#e6c158]" /> Upcoming Classes
          </h2>
          <p className="flex items-center gap-4 rounded-xl border border-emerald-200/20 bg-black/10 px-6 py-4 text-white/80">
            <Icon d={CALENDAR} /> Times are in {APP_TIMEZONE}.
          </p>
          <div className="text-center [&_li]:rounded-xl [&_li]:border [&_li]:border-emerald-200/20 [&_li]:p-4 [&_li]:text-left">
            <SessionList sessions={sessions} />
          </div>
        </section>

        <div className="flex flex-col items-center gap-3 [&_button]:text-white/70 [&_button]:hover:text-white">
          <Link
            href="/account"
            className="flex w-full max-w-md items-center justify-center gap-3 rounded-full border border-white/80 py-3.5 font-semibold transition hover:-translate-y-0.5 hover:bg-white/10"
          >
            <Icon d="M6 11h12v10H6zM9 11V7a3 3 0 0 1 6 0v4" /> Change password
          </Link>
          <LogoutButton />
        </div>
      </div>
    </SiteShell>
  );
}
