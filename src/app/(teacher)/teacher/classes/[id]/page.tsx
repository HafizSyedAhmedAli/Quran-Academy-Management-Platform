import Link from 'next/link';
import { getGoogleStatus } from '@/server/integrations/google/google-connection';
import { MeetLinkSection } from '@/features/meeting-links';
import { notFound } from 'next/navigation';
import { requireActor } from '@/server/auth/current-actor';
import { getSessionDetail, type SessionDetail } from '@/server/classes/class-queries';
import { NotFoundError } from '@/server/domain/errors';
import { localDateOf } from '@/server/domain/local-date';
import { listSessionProgress } from '@/server/progress/progress-queries';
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
  const google = await getGoogleStatus(actor);
  const today = localDateOf(new Date(), APP_TIMEZONE);
  const canStart = s.status === 'SCHEDULED' && s.localDate <= today;

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <Link className="underline" href="/teacher/schedule">
        ← Classes
      </Link>
      <h1 className="text-2xl font-semibold">{s.studentName}</h1>
      <Link className="underline" href={`/teacher/students/${s.studentId}/progress`}>
        View progress overview
      </Link>
      <p>Scheduled: {formatSessionStart(s.startsAt)}</p>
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

      {(s.meet || s.status === 'SCHEDULED' || s.status === 'IN_PROGRESS') && (
        <MeetLinkSection
          sessionId={s.id}
          current={s.meet}
          canEdit={s.status === 'SCHEDULED' || s.status === 'IN_PROGRESS'}
          googleConnected={google.connected}
        />
      )}

      {canStart && <StartClassButton sessionId={s.id} />}
      {s.status === 'IN_PROGRESS' && <EndClassForm sessionId={s.id} />}
      {s.status !== 'IN_PROGRESS' && (
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">
            {s.attendance ? 'Correct attendance' : 'Record attendance without teaching'}
          </h2>
          <AttendanceForm sessionId={s.id} sessionStatus={s.status} current={s.attendance} />
        </section>
      )}
      {attended && (
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Lesson record</h2>
          <LessonForm sessionId={s.id} lesson={s.lesson} />
        </section>
      )}
      {attended && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Progress</h2>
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
    </main>
  );
}
