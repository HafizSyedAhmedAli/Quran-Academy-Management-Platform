import { ArrowLeft, CalendarDays, Pencil } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireActor } from '@/server/auth/current-actor';
import { NotFoundError } from '@/server/domain/errors';
import { addDays, localDateOf } from '@/server/domain/local-date';
import { listSchedulesForStudent } from '@/server/schedules/schedule-queries';
import { getStudentDetail, type StudentDetail } from '@/server/students/teacher-queries';
import { weekdayLabel } from '@/entities/schedule';
import {
  AddScheduleForm,
  ChangeScheduleForm,
  EndScheduleForm,
  RemoveExceptionButton,
  SkipDateForm,
} from '@/features/schedule-management';
import { APP_TIMEZONE } from '@/shared/config/app';
import { SiteShell } from '../../../../../_site/site-shell';
import { panel } from '../../../../_components/teacher-page';

const pill = 'rounded-xl border border-white/20 px-4 py-2 text-sm';
const summary = 'cursor-pointer list-none rounded-full border px-5 py-2 font-semibold';
const dmy = (date: string) => date.split('-').reverse().join('/');

export default async function StudentSchedulePage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireActor('TEACHER');
  const { id } = await params;

  let student: StudentDetail;
  try {
    student = await getStudentDetail(actor, id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }

  const schedules = await listSchedulesForStudent(actor, id);
  const today = localDateOf(new Date(), APP_TIMEZONE);

  return (
    <SiteShell>
      <div className="themed rise relative z-10 w-full max-w-5xl space-y-5">
        <Link className="font-semibold text-[#e6c158] hover:underline" href="/teacher">
          <ArrowLeft className="inline size-4 align-text-bottom" /> Back to Dashboard
        </Link>
        <header className="flex items-center gap-5">
          <CalendarDays className="size-16 text-[#e6c158]" />
          <div>
            <h1 className="font-serif text-3xl font-bold sm:text-4xl">
              Schedule for <em className="text-[#e6c158]">{student.fullName}</em>
            </h1>
            <p className="mt-1 text-white/85">
              Manage your class schedule and availability. Times are in {APP_TIMEZONE}.
            </p>
          </div>
        </header>

        <section className={panel}>
          <AddScheduleForm studentId={student.id} today={today} />
        </section>

        <section className={`${panel} space-y-3`}>
          <h2 className="flex items-center gap-3 text-xl font-semibold">
            <CalendarDays className="size-7 text-[#e6c158]" /> Your Schedule
          </h2>
          {schedules.length === 0 ? (
            <p>No schedules yet.</p>
          ) : (
            <ul className="space-y-3">
              {schedules.map((s) => {
                const ended = s.effectiveTo !== null && s.effectiveTo < today;
                const label = `${weekdayLabel(s.weekday)} ${s.startTime}`;
                const next = addDays(s.effectiveFrom, 1);
                return (
                  <li
                    key={s.id}
                    data-testid="schedule-item"
                    className="space-y-3 rounded-2xl border border-white/20 p-4"
                  >
                    <div className="flex flex-wrap items-center gap-4">
                      <CalendarDays className="size-9 text-emerald-300" />
                      <div className="flex-1">
                        <strong className="block">{label}</strong>
                        <span className="text-sm text-white/75">{s.durationMinutes} min</span>
                      </div>
                      <span className={pill}>Start: {dmy(s.effectiveFrom)}</span>
                      <span className={pill}>
                        End date: {s.effectiveTo ? dmy(s.effectiveTo) : '—'}
                      </span>
                      {ended && <span className={pill}>Ended</span>}
                      {!ended && (
                        <>
                          <details className="open:w-full">
                            <summary className={`${summary} w-fit border-[#e6c158] text-[#e6c158]`}>
                              <Pencil className="inline size-4 align-text-bottom" /> Edit
                            </summary>
                            <div className="mt-3 space-y-4">
                              <ChangeScheduleForm
                                scheduleId={s.id}
                                label={label}
                                weekday={s.weekday}
                                startTime={s.startTime}
                                durationMinutes={s.durationMinutes}
                                defaultDate={next > today ? next : today}
                              />
                              <SkipDateForm scheduleId={s.id} label={label} />
                            </div>
                          </details>
                          <details className="open:w-full">
                            <summary className={`${summary} w-fit border-red-400 text-red-300`}>
                              End
                            </summary>
                            <div className="mt-3">
                              <EndScheduleForm scheduleId={s.id} defaultDate={today} />
                            </div>
                          </details>
                        </>
                      )}
                    </div>
                    {s.exceptions.length > 0 && (
                      <ul className="space-y-1 text-sm">
                        {s.exceptions.map((x) => (
                          <li key={x.id} data-testid="exception-item">
                            Skipped {x.localDate}
                            {x.reason ? ` (${x.reason})` : ''}{' '}
                            <RemoveExceptionButton exceptionId={x.id} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </SiteShell>
  );
}
