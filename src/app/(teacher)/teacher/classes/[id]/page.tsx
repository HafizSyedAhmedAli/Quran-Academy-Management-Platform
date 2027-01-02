import Link from 'next/link';
import { getGoogleStatus } from '@/server/integrations/google/google-connection';
import { MeetLinkSection } from '@/features/meeting-links';
import { notFound } from 'next/navigation';
import { requireActor } from '@/server/auth/current-actor';
import { getSessionDetail, type SessionDetail } from '@/server/classes/class-queries';
import { NotFoundError } from '@/server/domain/errors';
import { localDateOf } from '@/server/domain/local-date';
import { getProgressOverview, listSessionProgress } from '@/server/progress/progress-queries';
import { getStudentAttendanceSummary } from '@/server/students/dashboard-queries';
import { attendanceLabel } from '@/entities/attendance';
import { progressCategoryLabel, progressStatusLabel } from '@/entities/progress';
import { formatSessionStart } from '@/entities/session';
import {
  AttendanceForm,
  EndClassForm,
  LessonForm,
  StartClassButton,
} from '@/features/class-operations';
import { AddProgressForm, ProgressEntryActions } from '@/features/progress-tracking';
import { APP_TIMEZONE } from '@/shared/config/app';
import { SiteShell } from '../../../../_site/site-shell';
import { Icon, panel } from '../../../_components/teacher-page';

const CALENDAR = 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h1M12 14h1M16 14h1';
const BOOK = 'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14';
const PEOPLE =
  'M9 4a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7ZM3 20c0-8 12-8 12 0M16 5a3 3 0 0 1 0 6M17 14c3 .5 4 2.500 4 6';
const CHECK = 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8 12l3 3 5-6';
const CLIPBOARD = 'M8 5H5v16h14V5h-3M8 3h8v4H8zM8 14l3 3 5-6';

export default async function ClassDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireActor('TEACHER');
  const { id } = await params;

  let s: SessionDetail;
  try {
    s = await getSessionDetail(actor, id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }

  const attended = s.attendance?.status === 'PRESENT';
  const progress = attended ? await listSessionProgress(actor, s.id) : [];
  const [google, overview, summary] = await Promise.all([
    getGoogleStatus(actor),
    getProgressOverview(actor, s.studentId),
    getStudentAttendanceSummary(actor, s.studentId),
  ]);
  const ayatCompleted = overview.summary.QURAN_READING.surahs
    .flatMap((surah) => surah.completed)
    .reduce((total, range) => total + range.to - range.from + 1, 0);
  const stats = [
    { icon: BOOK, label: 'Quran Ayat Completed', value: ayatCompleted },
    { icon: PEOPLE, label: 'Total Classes', value: summary.totalClasses },
    {
      icon: CHECK,
      label: 'Attendance Rate',
      value: summary.attendanceRate === null ? '—' : `${summary.attendanceRate}%`,
    },
  ];
  const today = localDateOf(new Date(), APP_TIMEZONE);
  const canStart = s.status === 'SCHEDULED' && s.localDate <= today;

  return (
    <SiteShell>
      <div className="themed relative z-10 w-full max-w-5xl space-y-6">
        <Link className="inline-flex items-center gap-2 hover:text-[#e6c158]" href="/teacher">
          ← Back to Dashboard
        </Link>

        <header className="rise flex flex-wrap items-center gap-6">
          <span className="flex size-28 shrink-0 items-center justify-center rounded-full border-2 border-[#e6c158] bg-black/20 text-emerald-400">
            <svg aria-hidden="true" className="size-16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 3a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9ZM4 21c0-5 3.500-7 8-7s8 2 8 7z" />
            </svg>
          </span>
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-4">
              <h1 className="font-serif text-4xl font-bold break-words sm:text-5xl">
                {s.studentName}
              </h1>
              <span
                className={`flex items-center gap-2 rounded-full bg-emerald-900/70 px-4 py-1 before:size-2 before:rounded-full ${overview.student.isActive ? 'before:bg-emerald-400' : 'before:bg-white/40'}`}
              >
                {overview.student.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <p className="flex items-center gap-3">
                <Icon d={CALENDAR} className="size-6 text-[#e6c158]" />
                Scheduled: {formatSessionStart(s.startsAt)}
              </p>
              <p className="flex items-center gap-3">
                <Icon d={BOOK} className="size-6 text-[#e6c158]" />
                Lesson: {s.lesson?.sabaqJadeed ?? 'Not recorded yet'}
              </p>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-white/75">
              <p>
                Status: <span data-testid="session-status">{s.status}</span>
              </p>
              {s.actualStart && <p>Started: {formatSessionStart(s.actualStart)}</p>}
              {s.actualEnd && <p>Ended: {formatSessionStart(s.actualEnd)}</p>}
              {s.attendance && (
                <p>
                  Attendance: <span data-testid="attendance-status">{s.attendance.status}</span> (
                  {attendanceLabel(s.attendance.status)})
                </p>
              )}
              <Link className="underline" href={`/teacher/students/${s.studentId}/progress`}>
                View progress overview
              </Link>
            </div>
          </div>
        </header>

        <dl className={`rise ${panel} grid gap-5 sm:grid-cols-3 sm:divide-x sm:divide-white/20`}>
          {stats.map((stat) => (
            <div key={stat.label} className="flex items-center gap-4 sm:pl-5 sm:first:pl-0">
              <Icon d={stat.icon} className="size-10 text-[#e6c158]" />
              <div>
                <dt className="text-sm">{stat.label}</dt>
                <dd className="font-serif text-3xl font-bold">{stat.value}</dd>
              </div>
            </div>
          ))}
        </dl>

        {canStart && <StartClassButton sessionId={s.id} />}

        {(s.meet || s.status === 'SCHEDULED' || s.status === 'IN_PROGRESS') && (
          <MeetLinkSection
            sessionId={s.id}
            current={s.meet}
            canEdit={s.status === 'SCHEDULED' || s.status === 'IN_PROGRESS'}
            googleConnected={google.connected}
          />
        )}

        {s.status === 'IN_PROGRESS' && (
          <section className={`rise ${panel} space-y-4`}>
            <h2 className="font-serif text-2xl font-bold">End Class</h2>
            <EndClassForm sessionId={s.id} />
          </section>
        )}
        {s.status !== 'IN_PROGRESS' && (
          <section className={`rise ${panel} space-y-5`}>
            <div className="flex flex-wrap items-center gap-4">
              <span className="rounded-full border border-emerald-400/40 bg-black/15 p-4 text-[#e6c158]">
                <Icon d={CLIPBOARD} className="size-9" />
              </span>
              <div className="min-w-0 flex-1 basis-48">
                <h2 className="font-serif text-2xl font-bold">
                  {s.attendance ? 'Correct Attendance' : 'Record Attendance'}
                </h2>
                <p className="text-white/80">
                  {s.attendance
                    ? 'Change the attendance for this class.'
                    : 'Mark attendance for this class without teaching it.'}
                </p>
              </div>
              <p className="flex items-center gap-2 rounded-full bg-black/20 px-4 py-2 text-sm text-[#e6c158]">
                <Icon d={CALENDAR} className="size-5" /> {formatSessionStart(s.startsAt)}
              </p>
            </div>
            <AttendanceForm sessionId={s.id} sessionStatus={s.status} current={s.attendance} />
          </section>
        )}
        {attended && (
          <section className={`rise ${panel} space-y-3`}>
            <h2 className="font-serif text-2xl font-bold">Lesson record</h2>
            <LessonForm sessionId={s.id} lesson={s.lesson} />
          </section>
        )}
        {attended && (
          <section className={`rise ${panel} space-y-3`}>
            <h2 className="font-serif text-2xl font-bold">Progress</h2>
            {progress.length > 0 && (
              <ul className="space-y-2">
                {progress.map((p) => (
                  <li key={p.id} data-testid="progress-item" className="rounded border p-3">
                    <div>
                      <strong>{progressCategoryLabel(p.category)}:</strong> {p.reference} ·{' '}
                      {progressStatusLabel(p.status)}
                    </div>
                    {p.note && <div className="text-sm text-gray-600">Note: {p.note}</div>}
                    <ProgressEntryActions entryId={p.id} status={p.status} />
                  </li>
                ))}
              </ul>
            )}
            <AddProgressForm sessionId={s.id} />
          </section>
        )}
      </div>
    </SiteShell>
  );
}
