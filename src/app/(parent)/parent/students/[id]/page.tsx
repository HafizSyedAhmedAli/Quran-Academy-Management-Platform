import { notFound } from 'next/navigation';
import { requireActor } from '@/server/auth/current-actor';
import { listStudentHistoryForActor } from '@/server/classes/class-queries';
import { NotFoundError } from '@/server/domain/errors';
import { getProgressOverview } from '@/server/progress/progress-queries';
import { listReportsForStudent } from '@/server/reports/report-queries';
import { attendanceLabel } from '@/entities/attendance';
import { ProgressSummaryView } from '@/entities/progress';
import { formatSessionStart } from '@/entities/session';

type History = Awaited<ReturnType<typeof listStudentHistoryForActor>>;
type Overview = Awaited<ReturnType<typeof getProgressOverview>>;
type Reports = Awaited<ReturnType<typeof listReportsForStudent>>;

export default async function ParentStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireActor('PARENT');
  const { id } = await params;

  let history: History;
  let progress: Overview;
  let reports: Reports;
  try {
    [history, progress, reports] = await Promise.all([
      listStudentHistoryForActor(actor, id),
      getProgressOverview(actor, id),
      listReportsForStudent(actor, id),
    ]);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const { student, entries } = history;

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <h1 className="text-2xl font-semibold" data-testid="student-name">
        {student.fullName}
      </h1>
      <p>{student.isActive ? 'Active' : 'Inactive'}</p>

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Monthly reports</h2>
        {reports.length === 0 ? (
          <p>No reports available yet.</p>
        ) : (
          <ul className="space-y-1">
            {reports.map((r) => (
              <li key={r.id}>
                <a
                  className="underline"
                  data-testid="report-link"
                  href={`/api/reports/${r.id}/pdf`}
                >
                  Download {r.label} report (PDF)
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Progress recorded by the teacher</h2>
        <ProgressSummaryView lines={progress.lines} />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Class history</h2>
        {entries.length === 0 ? (
          <p>No classes recorded yet.</p>
        ) : (
          <ul className="space-y-3">
            {entries.map((e) => (
              <li key={e.id} data-testid="history-item" className="rounded border p-3">
                <div>
                  <strong>{formatSessionStart(e.startsAt)}</strong> ·{' '}
                  {attendanceLabel(e.attendance)}
                </div>
                {e.lesson?.sabaqJadeed && <div>Sabaq Jadeed: {e.lesson.sabaqJadeed}</div>}
                {e.lesson?.tajweedDua && <div>Tajweed / Dua: {e.lesson.tajweedDua}</div>}
                {e.lesson?.homeworkRemarks && (
                  <div>Homework / Remarks: {e.lesson.homeworkRemarks}</div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
