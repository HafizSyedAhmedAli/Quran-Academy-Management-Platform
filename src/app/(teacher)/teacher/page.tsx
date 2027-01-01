import { requireActor } from '@/server/auth/current-actor';
import { ensureUpcomingSessions } from '@/server/schedules/schedule-commands';
import { listDashboardStudents } from '@/server/students/dashboard-queries';
import { formatSessionStart } from '@/entities/session';
import { StudentDirectory } from '@/features/student-management';
import { SiteShell } from '../../_site/site-shell';
import { Icon, TeacherTabs } from '../_components/teacher-page';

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

        <TeacherTabs active="/teacher/students" />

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
