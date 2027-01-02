import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireActor } from '@/server/auth/current-actor';
import { NotFoundError } from '@/server/domain/errors';
import { localDateOf } from '@/server/domain/local-date';
import { monthKey, monthLabel, previousMonth } from '@/server/domain/report-period';
import { listReportsForStudent } from '@/server/reports/report-queries';
import { getStudentDetail, type StudentDetail } from '@/server/students/teacher-queries';
import { OpenReportForm } from '@/features/report-management';
import { APP_TIMEZONE } from '@/shared/config/app';
import { SiteShell } from '../../../../../_site/site-shell';
import { Icon } from '../../../../_components/teacher-page';

const PATHS = {
  back: 'M20 12H4M10 6l-6 6 6 6',
  file: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7',
  eye: 'M2 12c5-9 15-9 20 0-5 9-15 9-20 0ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
};

const dateFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: APP_TIMEZONE,
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: APP_TIMEZONE,
  hour: 'numeric',
  minute: '2-digit',
});

// The current month and the three years before it, newest first.
function monthOptions(today: string) {
  let period = { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
  return Array.from({ length: 37 }, () => {
    const option = {
      value: monthKey(period.year, period.month),
      label: monthLabel(period.year, period.month),
    };
    period = previousMonth(monthKey(period.year, period.month) + '-01');
    return option;
  });
}

export default async function StudentReportsPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireActor('TEACHER');
  const { id } = await params;

  let student: StudentDetail;
  try {
    student = await getStudentDetail(actor, id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }

  const reports = await listReportsForStudent(actor, id);
  const today = localDateOf(new Date(), APP_TIMEZONE);
  const prev = previousMonth(today);

  return (
    <SiteShell>
      <div className="relative z-10 w-full self-start">
        <div className="space-y-6 lg:ml-[22%] lg:w-[72%] lg:max-w-[1200px]">
          <header className="rise space-y-3">
            <Link
              href="/teacher"
              className="flex w-fit items-center gap-3 font-semibold text-[#e6c158] underline underline-offset-4"
            >
              <Icon d={PATHS.back} className="size-5" /> Back to Dashboard
            </Link>
            <div className="flex items-center gap-6 sm:gap-10">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-20 shrink-0 fill-[#e6c158]"
              >
                <path d="M6 1h3v3h6V1h3v3h2q2 0 2 2v15q0 2-2 2H4q-2 0-2-2V6q0-2 2-2h2V1ZM5 10v10h14V10H5Zm2 2h2.500v2.500H7V12Zm3.700 0h2.600v2.500h-2.600V12Zm3.800 0H17v2.500h-2.500V12ZM7 15.800h2.500v2.500H7v-2.500Zm3.700 0h2.600v2.500h-2.600v-2.500Zm3.800 0H17v2.500h-2.500v-2.500Z" />
              </svg>
              <div className="min-w-0">
                <h1 className="font-serif text-3xl font-bold break-words sm:text-5xl">
                  Monthly reports for{' '}
                  <Link
                    href={`/teacher/students/${student.id}`}
                    className="text-[#e6c158] italic hover:underline"
                  >
                    {student.fullName}
                  </Link>
                </h1>
                <p className="mt-2 text-lg text-white/85">
                  View and manage your monthly progress reports.
                </p>
              </div>
            </div>
          </header>

          <section className="rise space-y-6 rounded-3xl border-2 border-emerald-300/70 bg-gradient-to-br from-[#125c3a]/90 via-[#06392a]/90 to-[#0b4a31]/90 p-5 shadow-2xl [animation-delay:150ms] sm:p-8">
            <OpenReportForm
              studentId={student.id}
              defaultMonth={monthKey(prev.year, prev.month)}
              months={monthOptions(today)}
            />
            <div className="border-t border-emerald-300/40 pt-6">
              {reports.length === 0 ? (
                <p>No reports yet.</p>
              ) : (
                <ul className="space-y-3">
                  {reports.map((r) => (
                    <li
                      key={r.id}
                      data-testid="report-item"
                      className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-2xl border border-emerald-300/40 bg-black/10 px-6 py-5"
                    >
                      <Icon d={PATHS.file} className="size-12 text-[#e6c158]" />
                      <div className="min-w-0 flex-1 basis-56">
                        <p className="flex flex-wrap items-center gap-3">
                          <span className="font-serif text-2xl font-bold">
                            {r.label} - version {r.version}
                          </span>
                          <span
                            className={`rounded-full px-3 py-0.5 text-sm font-semibold ${r.status === 'DRAFT' ? 'bg-emerald-400 text-[#052218]' : 'bg-[#e6c158] text-[#052218]'}`}
                          >
                            {r.status}
                          </span>
                        </p>
                        <p className="mt-1 text-white/85">
                          Last updated: {dateFormat.format(r.updatedAt)} •{' '}
                          {timeFormat.format(r.updatedAt)}
                        </p>
                      </div>
                      <Link
                        href={`/teacher/reports/${r.id}`}
                        className="flex items-center gap-4 rounded-full border-2 border-[#e6c158] px-8 py-3 font-semibold text-[#e6c158] transition hover:-translate-y-0.5 hover:bg-[#e6c158]/10"
                      >
                        <Icon d={PATHS.eye} className="size-6" /> View report
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      </div>
    </SiteShell>
  );
}
