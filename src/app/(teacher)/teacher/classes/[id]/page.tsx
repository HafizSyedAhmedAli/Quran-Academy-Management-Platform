import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  CircleCheck,
  ClipboardCheck,
  UserRound,
  Users,
} from 'lucide-react';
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
import { panel } from '../../../_components/teacher-page';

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
    { icon: BookOpen, label: 'Quran Ayat Completed', value: ayatCompleted },
    { icon: Users, label: 'Total Classes', value: summary.totalClasses },
    {
      icon: CircleCheck,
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
          <ArrowLeft className="size-4" /> Back to Dashboard
        </Link>

        <header className="rise flex flex-wrap items-center gap-6">
          <span className="flex size-28 shrink-0 items-center justify-center rounded-full border-2 border-[#e6c158] bg-black/20 text-emerald-400">
            <UserRound className="size-14" />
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
                <CalendarDays className="size-6 text-[#e6c158]" />
                Scheduled: {formatSessionStart(s.startsAt)}
              </p>
              <p className="flex items-center gap-3">
                <BookOpen className="size-6 text-[#e6c158]" />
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
              <stat.icon className="size-10 text-[#e6c158]" />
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
                <ClipboardCheck className="size-9" />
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
                <CalendarDays className="size-5" /> {formatSessionStart(s.startsAt)}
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
