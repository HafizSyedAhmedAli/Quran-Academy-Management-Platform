import Link from 'next/link';
import { requireActor } from '@/server/auth/current-actor';
import { ensureUpcomingSessions } from '@/server/schedules/schedule-commands';
import { listDashboardStudents } from '@/server/students/dashboard-queries';
import { formatSessionStart } from '@/entities/session';
import { LogoutButton } from '@/features/authentication';
import { StudentDirectory } from '@/features/student-management';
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

const TABS = [
  {
    label: 'Students',
    href: '/teacher/students',
    icon: 'M2 9l10-5 10 5-10 5L2 9Zm4 2v5c3 3 9 3 12 0v-5M22 9v6',
  },
  {
    label: 'Parents',
    href: '/teacher/parents',
    icon: 'M9 4a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7ZM3 20c0-8 12-8 12 0M16 5a3 3 0 0 1 0 6M17 14c3 .5 4 2.500 4 6',
  },
  {
    label: 'Upcoming classes',
    href: '/teacher/schedule',
    icon: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h1M12 14h1',
  },
  {
    label: 'Integrations',
    href: '/teacher/integrations',
    icon: 'M4 20h16M6 20v-6h2v6M11 20V9h2v11M16 20V4h2v16',
  },
  {
    label: 'Account',
    href: '/account',
    icon: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM5 20c0-8 14-8 14 0Z',
  },
];

const tab =
  'flex items-center justify-center gap-3 rounded-full px-6 py-4 font-semibold whitespace-nowrap transition';

export default async function TeacherHome() {
  const actor = await requireActor('TEACHER');
  await ensureUpcomingSessions(actor); // idempotent, so that "Next Class" is up to date
  const students = await listDashboardStudents(actor);
  return (
    <SiteShell>
      <div className="relative z-10 w-full max-w-7xl space-y-8">
        <header className="rise flex flex-col items-center gap-8 md:flex-row">
          <div className="relative flex size-40 shrink-0 items-center justify-center rounded-full border-4 border-[#e6c158] bg-black/20">
            <svg aria-hidden="true" className="size-28" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 7V5c0-3 8-3 8 0v2zM8.500 8h7c0 6-7 6-7 0ZM4 22c0-6 3-8 5-8l3 3 3-3c2 0 5 2 5 8z" />
            </svg>
            <span className="absolute right-0 bottom-1 rounded-full bg-[#e6c158] p-1.5 text-[#06281b]">
              <Icon d="M5 12l5 5 9-10" className="size-6" />
            </span>
          </div>
          <div className="w-full max-w-3xl">
            <h1 className="flex items-center gap-5 border-b border-[#e6c158] pb-4 font-serif text-4xl font-bold sm:text-6xl">
              <Icon
                d="M7 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM2 21v-4c0-4 7-4 9-2l5-3M11 5V3h11v13h-8M14 7h5M14 11h5"
                className="size-16 text-[#e6c158]"
              />
              <span>
                Teacher <em className="text-[#e6c158]">Dashboard</em>
              </span>
            </h1>
            <p className="mt-4 text-xl">Manage your students, classes and progress reports.</p>
          </div>
        </header>

        <div className="rise mx-auto flex w-fit max-w-full flex-wrap justify-center divide-white/20 rounded-4xl border border-white/25 bg-[#052d1f]/90 [animation-delay:100ms] xl:flex-nowrap xl:divide-x">
          <nav aria-label="Dashboard" className="contents">
            {TABS.map((t, i) => (
              <Link
                key={t.href}
                href={t.href}
                className={`${tab} ${i === 0 ? 'bg-[#e6c158] text-[#06281b] hover:brightness-110' : 'hover:bg-white/10'}`}
              >
                <Icon d={t.icon} /> {t.label}
              </Link>
            ))}
          </nav>
          <LogoutButton className={`${tab} hover:bg-white/10`}>
            <Icon d="M10 4H4v16h6M9 12h11M16 8l4 4-4 4" /> Log out
          </LogoutButton>
        </div>

        <section className="rise rounded-3xl border border-emerald-400/50 bg-gradient-to-br from-[#0a3f2a] via-[#052d1f] to-[#073a27] p-5 shadow-2xl [animation-delay:200ms] sm:p-9">
          <StudentDirectory
            students={students.map(({ nextClassAt, ...s }) => ({
              ...s,
              nextClass: nextClassAt ? formatSessionStart(nextClassAt) : null,
            }))}
          />
        </section>
      </div>
    </SiteShell>
  );
}
