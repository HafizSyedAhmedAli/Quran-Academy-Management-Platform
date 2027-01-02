import {
  ArrowLeft,
  AudioLines,
  BookOpen,
  CalendarDays,
  ChartColumn,
  Check,
  Clock,
  Eye,
  HandHeart,
  History,
  Minus,
  UserRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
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

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  QURAN_READING: BookOpen,
  TAJWEED: AudioLines,
  DUA_SURAH: HandHeart,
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
              <ArrowLeft className="size-5" /> Back to Students
            </Link>
            <div className="flex items-center gap-6 border-b border-[#e6c158]/50 pb-4">
              <span className="flex size-24 shrink-0 items-center justify-center rounded-full border-2 border-[#e6c158]">
                <UserRound className="size-14 text-emerald-400" />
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
              const CategoryIcon = CATEGORY_ICONS[c.value]!;
              const recorded = lines[c.value] ?? [];
              const ongoing = recorded.some((l) => l.endsWith('in progress'));
              const StateIcon = recorded.length === 0 ? Minus : ongoing ? Clock : Check;
              return (
                <section
                  key={c.value}
                  className={`${panel} flex items-center gap-4 rounded-2xl p-5`}
                >
                  <CategoryIcon className="size-11 text-[#e6c158]" />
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
                    <StateIcon className="size-5" />
                  </span>
                </section>
              );
            })}
            <section className={`${panel} flex items-center gap-4 rounded-2xl p-5`}>
              <ChartColumn className="size-11 text-[#e6c158]" />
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
              <History className="size-9 text-[#e6c158]" /> Recent Entries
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
                      <CalendarDays className="size-7 text-[#e6c158]" />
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
                      {e.status === 'COMPLETED' ? (
                        <Check className="size-5" />
                      ) : (
                        <Clock className="size-5" />
                      )}
                      {progressStatusLabel(e.status)}
                    </span>
                    <Link
                      href={`/teacher/classes/${e.sessionId}`}
                      className="flex items-center gap-3 rounded-full border-2 border-[#e6c158] px-5 py-1.5 font-semibold text-[#e6c158] transition hover:-translate-y-0.5 hover:bg-[#e6c158]/10"
                    >
                      <Eye className="size-5" /> View Details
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
