import {
  BookOpen,
  CalendarDays,
  ChartColumn,
  ChevronRight,
  CircleCheck,
  GraduationCap,
  Settings,
  Star,
  UserRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireActor } from '@/server/auth/current-actor';
import { listStudentHistoryForActor } from '@/server/classes/class-queries';
import { attendanceRate } from '@/server/domain/class-calculations';
import { NotFoundError } from '@/server/domain/errors';
import { getProgressOverview } from '@/server/progress/progress-queries';
import { listReportsForStudent } from '@/server/reports/report-queries';
import { getStudentMemberSince } from '@/server/students/student-queries';
import { attendanceLabel } from '@/entities/attendance';
import { PROGRESS_CATEGORY_OPTIONS } from '@/entities/progress';
import { formatSessionStart } from '@/entities/session';
import { APP_TIMEZONE } from '@/shared/config/app';
import { SiteShell } from '../../../../_site/site-shell';

type History = Awaited<ReturnType<typeof listStudentHistoryForActor>>;
type Overview = Awaited<ReturnType<typeof getProgressOverview>>;
type Reports = Awaited<ReturnType<typeof listReportsForStudent>>;

const panel =
  'rounded-2xl border border-emerald-400/40 bg-gradient-to-br from-[#0a3f2a] via-[#052d1f] to-[#07301f] shadow-2xl';

export default async function ParentStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireActor('PARENT');
  const { id } = await params;

  let history: History;
  let progress: Overview;
  let reports: Reports;
  let memberSince: Date;
  try {
    [history, progress, reports, memberSince] = await Promise.all([
      listStudentHistoryForActor(actor, id),
      getProgressOverview(actor, id),
      listReportsForStudent(actor, id),
      getStudentMemberSince(actor, id),
    ]);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const { student, entries } = history;

  const rate = attendanceRate(entries.map((e) => e.attendance));

  const facts = [
    {
      icon: CalendarDays,
      label: 'Member Since',
      value: new Intl.DateTimeFormat('en-US', {
        month: 'short',
        year: 'numeric',
        timeZone: APP_TIMEZONE,
      }).format(memberSince),
    },
    { icon: BookOpen, label: 'Total Reports', value: reports.length },
  ];

  const category = (
    value: (typeof PROGRESS_CATEGORY_OPTIONS)[number]['value'],
    Icon: LucideIcon,
  ) => {
    const lines = progress.lines[value];
    return (
      <div className="flex gap-4">
        <Icon className="size-8 text-[#e6c158]" />
        <div className="min-w-0 space-y-1">
          <h3 className="text-lg font-semibold">
            {PROGRESS_CATEGORY_OPTIONS.find((o) => o.value === value)?.label}
          </h3>
          {lines.length === 0 ? (
            <p className="text-white/70">Nothing recorded yet.</p>
          ) : (
            <ul className="space-y-1 text-white/85">
              {lines.map((line) => (
                <li key={line} data-testid="progress-line">
                  {line}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    );
  };

  return (
    <SiteShell>
      <div className="relative z-10 grid w-full max-w-7xl items-start gap-8 lg:grid-cols-[22rem_1fr]">
        <aside className={`${panel} rise px-7 py-8`}>
          <div className="mx-auto flex size-32 items-center justify-center rounded-full border-2 border-[#e6c158] bg-black/20 text-emerald-400">
            <UserRound className="size-16" />
          </div>
          <h2
            className="mt-5 text-center font-serif text-4xl font-bold break-words"
            data-testid="student-name"
          >
            {student.fullName}
          </h2>
          <p
            className={`mx-auto mt-3 flex w-fit items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-900/50 px-4 py-1 before:size-2 before:rounded-full ${student.isActive ? 'before:bg-emerald-400' : 'before:bg-white/40'}`}
          >
            {student.isActive ? 'Active' : 'Inactive'}
          </p>

          <dl className="mt-6 space-y-4 border-t border-[#e6c158]/40 pt-6">
            {facts.map((f) => (
              <div key={f.label} className="flex items-center gap-4">
                <f.icon className="size-7 text-[#e6c158]" />
                <div>
                  <dt>{f.label}</dt>
                  <dd className="text-white/85">{f.value}</dd>
                </div>
              </div>
            ))}
          </dl>

          <div className="mt-6">
            <p id="attendance-label">Attendance</p>
            {rate === null ? (
              <p className="text-white/70">No classes recorded yet.</p>
            ) : (
              <div className="mt-2 flex items-center gap-4">
                <div
                  role="progressbar"
                  aria-labelledby="attendance-label"
                  aria-valuenow={rate}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-3 flex-1 overflow-hidden rounded-full bg-emerald-900"
                >
                  <div
                    className="h-full rounded-full bg-emerald-400"
                    style={{ width: `${rate}%` }}
                  />
                </div>
                <span className="font-semibold">{rate}%</span>
              </div>
            )}
          </div>

          <Link
            href="/account"
            className="mt-8 flex items-center justify-center gap-3 rounded-full border border-[#e6c158] py-3 font-semibold transition hover:-translate-y-0.5 hover:bg-[#e6c158]/10"
          >
            <Settings className="size-6" /> Account Settings
            <ChevronRight className="size-4" />
          </Link>
          <Link
            href="/parent"
            className="mt-4 block text-center text-sm text-white/70 hover:text-[#e6c158]"
          >
            ← My Children
          </Link>
        </aside>

        <div className="rise min-w-0 space-y-5 [animation-delay:150ms]">
          <h1 className="flex items-center gap-5 border-b border-[#e6c158]/40 pb-4 font-serif text-5xl font-bold">
            <BookOpen className="size-16 text-[#e6c158]" />
            <span>
              My <em className="text-[#e6c158]">Profile</em>
            </span>
          </h1>

          <section className={`${panel} flex gap-4 p-6`}>
            <ChartColumn className="size-8 text-[#e6c158]" />
            <div className="min-w-0 flex-1 space-y-2">
              <h2 className="font-serif text-2xl font-semibold">Monthly Reports</h2>
              {reports.length === 0 ? (
                <p>No reports available yet.</p>
              ) : (
                <ul className="max-h-40 space-y-1 overflow-y-auto">
                  {reports.map((r) => (
                    <li key={r.id}>
                      <a
                        className="underline hover:text-[#e6c158]"
                        data-testid="report-link"
                        href={`/api/reports/${r.id}/pdf`}
                      >
                        Download {r.label} report (PDF)
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <span className="hidden self-center rounded-full border border-emerald-400/40 bg-emerald-900/50 p-4 text-emerald-300 sm:block">
              <CalendarDays className="size-9" />
            </span>
          </section>

          <section className={`${panel} p-6`}>
            <h2 className="flex items-center gap-4 font-serif text-2xl font-semibold">
              <CircleCheck className="size-9 text-[#e6c158]" /> Progress Recorded by the Teacher
            </h2>
            <div className="mt-5 grid md:grid-cols-2">
              <div className="pb-5 md:border-r md:border-b md:border-white/15 md:pr-6">
                {category('QURAN_READING', BookOpen)}
              </div>
              <div className="border-t border-white/15 py-5 md:border-t-0 md:border-b md:pt-0 md:pl-6">
                {category('TAJWEED', CalendarDays)}
              </div>
              <div className="border-t border-white/15 py-5 md:border-t-0 md:border-r md:pr-6">
                {category('DUA_SURAH', GraduationCap)}
              </div>
              <div className="border-t border-white/15 pt-5 md:border-t-0 md:pl-6">
                <h3 className="flex items-center gap-4 text-lg font-semibold">
                  <Star className="size-8 text-[#e6c158]" /> Class History
                </h3>
                {entries.length === 0 ? (
                  <p className="mt-2 text-white/70">No classes recorded yet.</p>
                ) : (
                  <ul className="mt-3 max-h-96 overflow-y-auto pr-2">
                    {entries.map((e) => (
                      <li
                        key={e.id}
                        data-testid="history-item"
                        className="relative pb-3 pl-8 before:absolute before:top-4 before:left-1 before:size-3 before:rounded-full before:bg-emerald-400 after:absolute after:top-8 after:-bottom-3 after:left-[9px] after:w-px after:bg-emerald-400/50 last:after:hidden"
                      >
                        <div className="rounded-xl border border-emerald-200/20 bg-black/15 px-4 py-2.5 text-sm break-words">
                          <div>
                            <strong className="text-base">{formatSessionStart(e.startsAt)}</strong>{' '}
                            · {attendanceLabel(e.attendance)}
                          </div>
                          {e.lesson?.sabaqJadeed && <div>Sabaq Jadeed: {e.lesson.sabaqJadeed}</div>}
                          {e.lesson?.tajweedDua && <div>Tajweed / Dua: {e.lesson.tajweedDua}</div>}
                          {e.lesson?.homeworkRemarks && (
                            <div>Homework / Remarks: {e.lesson.homeworkRemarks}</div>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </SiteShell>
  );
}
