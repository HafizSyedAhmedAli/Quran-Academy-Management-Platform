import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireActor } from '@/server/auth/current-actor';
import { listStudentHistoryForActor } from '@/server/classes/class-queries';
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

function Icon({ d, className = 'size-7' }: { d: string; className?: string }) {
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

const BOOK = 'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14';
const CHART = 'M4 20h17M6 20v-7h2v7M12 20V5h2v15M18 20V10h2v10';
const CHECK = 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8 12l3 3 5-6';
const CALENDAR = 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h1M12 14h1M16 14h1M8 17h1M12 17h1';
const CAP = 'M2 9l10-5 10 5-10 5L2 9Zm4 2v5c3 3 9 3 12 0v-5M22 9v6';
const STAR =
  'M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L12 17.500l-5.600 2.900 1.1-6.300L3 9.700l6.200-.9L12 3Z';
const GEAR =
  'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM10 3h4l.5 2.500 2 1.1 2.400-.9 2 3.500-1.900 1.700v2.200l1.900 1.700-2 3.500-2.400-.9-2 1.1L14 21h-4l-.5-2.500-2-1.1-2.400.9-2-3.500 1.900-1.700v-2.200L3.100 9.200l2-3.500 2.400.9 2-1.1L10 3Z';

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

  // Share of held classes the student attended. Leave and cancellations are not counted.
  const present = entries.filter((e) => e.attendance === 'PRESENT').length;
  const held = present + entries.filter((e) => e.attendance === 'STUDENT_ABSENT').length;
  const attendanceRate = held === 0 ? null : Math.round((present / held) * 100);

  const facts = [
    {
      icon: CALENDAR,
      label: 'Member Since',
      value: new Intl.DateTimeFormat('en-US', {
        month: 'short',
        year: 'numeric',
        timeZone: APP_TIMEZONE,
      }).format(memberSince),
    },
    { icon: BOOK, label: 'Total Reports', value: reports.length },
  ];

  const category = (value: (typeof PROGRESS_CATEGORY_OPTIONS)[number]['value'], icon: string) => {
    const lines = progress.lines[value];
    return (
      <div className="flex gap-4">
        <Icon d={icon} className="size-8 text-[#e6c158]" />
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
            <svg aria-hidden="true" className="size-20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 3a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9ZM4 21c0-5 3.500-7 8-7s8 2 8 7z" />
            </svg>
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
                <Icon d={f.icon} className="size-7 text-[#e6c158]" />
                <div>
                  <dt>{f.label}</dt>
                  <dd className="text-white/85">{f.value}</dd>
                </div>
              </div>
            ))}
          </dl>

          <div className="mt-6">
            <p id="attendance-label">Attendance</p>
            {attendanceRate === null ? (
              <p className="text-white/70">No classes recorded yet.</p>
            ) : (
              <div className="mt-2 flex items-center gap-4">
                <div
                  role="progressbar"
                  aria-labelledby="attendance-label"
                  aria-valuenow={attendanceRate}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-3 flex-1 overflow-hidden rounded-full bg-emerald-900"
                >
                  <div
                    className="h-full rounded-full bg-emerald-400"
                    style={{ width: `${attendanceRate}%` }}
                  />
                </div>
                <span className="font-semibold">{attendanceRate}%</span>
              </div>
            )}
          </div>

          <Link
            href="/account"
            className="mt-8 flex items-center justify-center gap-3 rounded-full border border-[#e6c158] py-3 font-semibold transition hover:-translate-y-0.5 hover:bg-[#e6c158]/10"
          >
            <Icon d={GEAR} className="size-6" /> Account Settings
            <span aria-hidden="true">›</span>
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
            <Icon d={BOOK} className="size-16 text-[#e6c158]" />
            <span>
              My <em className="text-[#e6c158]">Profile</em>
            </span>
          </h1>

          <section className={`${panel} flex gap-4 p-6`}>
            <Icon d={CHART} className="size-8 text-[#e6c158]" />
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
              <Icon d={CALENDAR} className="size-9" />
            </span>
          </section>

          <section className={`${panel} p-6`}>
            <h2 className="flex items-center gap-4 font-serif text-2xl font-semibold">
              <Icon d={CHECK} className="size-9 text-[#e6c158]" /> Progress Recorded by the Teacher
            </h2>
            <div className="mt-5 grid md:grid-cols-2">
              <div className="pb-5 md:border-r md:border-b md:border-white/15 md:pr-6">
                {category('QURAN_READING', BOOK)}
              </div>
              <div className="border-t border-white/15 py-5 md:border-t-0 md:border-b md:pt-0 md:pl-6">
                {category('TAJWEED', CALENDAR)}
              </div>
              <div className="border-t border-white/15 py-5 md:border-t-0 md:border-r md:pr-6">
                {category('DUA_SURAH', CAP)}
              </div>
              <div className="border-t border-white/15 pt-5 md:border-t-0 md:pl-6">
                <h3 className="flex items-center gap-4 text-lg font-semibold">
                  <Icon d={STAR} className="size-8 text-[#e6c158]" /> Class History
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
