import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireActor } from '@/server/auth/current-actor';
import { getSessionDetail, type SessionDetail } from '@/server/classes/class-queries';
import { NotFoundError } from '@/server/domain/errors';
import { localDateOf } from '@/server/domain/local-date';
import { attendanceLabel } from '@/entities/attendance';
import { formatSessionStart } from '@/entities/session';
import {
  AttendanceForm,
  EndClassForm,
  LessonForm,
  StartClassButton,
} from '@/features/class-operations';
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

  const today = localDateOf(new Date(), APP_TIMEZONE);
  const canStart = s.status === 'SCHEDULED' && s.localDate <= today;

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <Link className="underline" href="/teacher/schedule">
        ← Classes
      </Link>
      <h1 className="text-2xl font-semibold">{s.studentName}</h1>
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
      {s.attendance?.status === 'PRESENT' && (
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Lesson record</h2>
          <LessonForm sessionId={s.id} lesson={s.lesson} />
        </section>
      )}
    </main>
  );
}
