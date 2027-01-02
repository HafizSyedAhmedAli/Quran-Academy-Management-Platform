import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireActor } from '@/server/auth/current-actor';
import { NotFoundError } from '@/server/domain/errors';
import { getProgressOverview, type ProgressOverview } from '@/server/progress/progress-queries';
import { getStudentAttendanceSummary } from '@/server/students/dashboard-queries';
import {
  PROGRESS_CATEGORY_OPTIONS,
  progressCategoryLabel,
  progressStatusLabel,
} from '@/entities/progress';
import { SiteShell } from '../../../../../_site/site-shell';
import { Icon } from '../../../../_components/teacher-page';

const PATHS = {
  back: 'M20 12H4M10 6l-6 6 6 6',
  book: 'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14',
  tajweed: 'M4 14c0 6 12 6 14 0M11 14c0-5 7-5 7 0h-7M12 5v1M8 8c2-2 3 2 6-1',
  dua: 'M11 21v-7L7 9V4c3 1 4 5 4 9M13 21v-7l4-5V4c-3 1-4 5-4 9M7 14l-3 3 3 4M17 14l3 3-3 4',
  chart: 'M4 20h16M6 20v-5h2v5M11 20v-9h2v9M16 20V8h2v12M4 11l6-6 4 3 6-5',
  history: 'M4 12a8 8 0 1 0 2.500-6L4 8M4 3v5h5M12 8v5l3 2',
  calendar: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h1M12 14h1M16 14h1M8 17h1M12 17h1',
  check: 'M5 13l4 4L19 7',
  dash: 'M6 12h12',
  clock: 'M12 6v6l4 2',
  eye: 'M2 12c5-9 15-9 20 0-5 9-15 9-20 0ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
};

const CATEGORY_ICONS: Record<string, string> = {
  QURAN_READING: PATHS.book,
  TAJWEED: PATHS.tajweed,
  DUA_SURAH: PATHS.dua,
};

const panel =
  'rise border border-emerald-300/70 bg-gradient-to-br from-[#125c3a]/90 via-[#06392a]/90 to-[#0b4a31]/90 shadow-2xl [animation-delay:150ms]';

export default async function TeacherProgressPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireActor('TEACHER');
  const { id } = await params;

  let overview: ProgressOverview;
  try {
    overview = await getProgressOverview(actor, id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const { student, lines, entries } = overview;
  const { attendanceRate } = await getStudentAttendanceSummary(actor, student.id);

  return (
    <SiteShell>
      <div className="relative z-10 w-full self-start">
        <div className="space-y-6 lg:ml-[22%] lg:w-[72%] lg:max-w-[1200px]">
          <header className="rise space-y-3">
            <Link
              href="/teacher/students"
              className="flex w-fit items-center gap-3 font-semibold text-[#e6c158] underline underline-offset-4"
            >
              <Icon d={PATHS.back} className="size-5" /> Back to Students
            </Link>
            <div className="flex items-center gap-6 border-b border-[#e6c158]/50 pb-4">
              <span className="flex size-24 shrink-0 items-center justify-center rounded-full border-2 border-[#e6c158]">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-16 fill-emerald-400">
                  <path d="M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM5 20c0-8 14-8 14 0z" />
                </svg>
              </span>
              <div className="min-w-0">
                <h1 className="font-serif text-4xl font-bold break-words sm:text-5xl">
                  Progress for{' '}
                  <Link
                    href={`/teacher/students/${student.id}`}
                    className="text-[#e6c158] italic hover:underline"
                  >
                    {student.fullName}
                  </Link>
                </h1>
                <p className="mt-2 text-lg text-white/85">
                  Review the student&apos;s recorded facts and recent activity.
                </p>
              </div>
            </div>
          </header>

          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            {PROGRESS_CATEGORY_OPTIONS.map((c) => {
              const recorded = lines[c.value] ?? [];
              const ongoing = recorded.some((l) => l.endsWith('in progress'));
              return (
                <section
                  key={c.value}
                  className={`${panel} flex items-center gap-4 rounded-2xl p-5`}
                >
                  <Icon d={CATEGORY_ICONS[c.value]!} className="size-11 text-[#e6c158]" />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-semibold">{c.label}</h2>
                    {recorded.length === 0 ? (
                      <p className="text-sm text-white/80">Not recorded yet</p>
                    ) : (
                      <ul className="text-sm">
                        {recorded.map((line) => (
                          <li key={line} data-testid="progress-line">
                            {line}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <span
                    className={`flex size-8 shrink-0 items-center justify-center rounded-full ${recorded.length === 0 ? 'bg-white/20' : ongoing ? 'bg-amber-500' : 'bg-emerald-500'}`}
                  >
                    <Icon
                      d={recorded.length === 0 ? PATHS.dash : ongoing ? PATHS.clock : PATHS.check}
                      className="size-5"
                    />
                  </span>
                </section>
              );
            })}
            <section className={`${panel} flex items-center gap-4 rounded-2xl p-5`}>
              <Icon d={PATHS.chart} className="size-11 text-[#e6c158]" />
              <div className="flex-1">
                <h2 className="text-lg font-semibold">Attendance</h2>
                <p className="text-2xl font-bold">
                  {attendanceRate === null ? '–' : `${attendanceRate}%`}
                </p>
              </div>
              <span
                aria-hidden="true"
                className="flex size-14 shrink-0 items-center justify-center rounded-full"
                style={{ background: `conic-gradient(#4ade80 ${attendanceRate ?? 0}%, #0a5c3c 0)` }}
              >
                <span className="size-10 rounded-full bg-[#07392a]" />
              </span>
            </section>
          </div>

          <section className={`${panel} space-y-3 rounded-3xl p-4 sm:p-6`}>
            <h2 className="flex items-center gap-4 text-2xl font-bold">
              <Icon d={PATHS.history} className="size-9 text-[#e6c158]" /> Recent Entries
            </h2>
            {entries.length === 0 ? (
              <p className="px-2 py-3">No entries yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {entries.map((e) => (
                  <li
                    key={e.id}
                    className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-emerald-400/20 bg-black/15 px-5 py-3"
                  >
                    <span className="flex items-center gap-6 font-semibold md:border-r md:border-white/25 md:pr-10">
                      <Icon d={PATHS.calendar} className="size-7 text-[#e6c158]" />
                      {e.localDate}
                    </span>
                    <div className="min-w-0 flex-1 basis-56">
                      <p>
                        {progressCategoryLabel(e.category)}: {e.reference}
                      </p>
                      {e.note && <p className="text-sm text-white/70">Note: {e.note}</p>}
                    </div>
                    <span
                      className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold ${e.status === 'COMPLETED' ? 'bg-emerald-600/50' : 'bg-amber-600/40'}`}
                    >
                      <Icon
                        d={e.status === 'COMPLETED' ? PATHS.check : PATHS.clock}
                        className="size-5"
                      />
                      {progressStatusLabel(e.status)}
                    </span>
                    <Link
                      href={`/teacher/classes/${e.sessionId}`}
                      className="flex items-center gap-3 rounded-full border-2 border-[#e6c158] px-5 py-1.5 font-semibold text-[#e6c158] transition hover:-translate-y-0.5 hover:bg-[#e6c158]/10"
                    >
                      <Icon d={PATHS.eye} className="size-5" /> View Details
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </SiteShell>
  );
}
