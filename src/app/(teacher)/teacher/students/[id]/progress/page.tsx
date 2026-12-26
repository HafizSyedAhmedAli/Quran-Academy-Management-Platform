import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireActor } from '@/server/auth/current-actor';
import { NotFoundError } from '@/server/domain/errors';
import { getProgressOverview, type ProgressOverview } from '@/server/progress/progress-queries';
import {
  ProgressSummaryView,
  progressCategoryLabel,
  progressStatusLabel,
} from '@/entities/progress';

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

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <Link className="underline" href={`/teacher/students/${overview.student.id}`}>
        ← {overview.student.fullName}
      </Link>
      <h1 className="text-2xl font-semibold">Progress for {overview.student.fullName}</h1>
      <p className="text-sm text-gray-600">
        Facts from the entries you recorded. This is not a report; you review and confirm the
        monthly summary yourself.
      </p>
      <ProgressSummaryView lines={overview.lines} />

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Recent entries</h2>
        {overview.entries.length === 0 ? (
          <p>No entries yet.</p>
        ) : (
          <ul className="space-y-2">
            {overview.entries.map((e) => (
              <li key={e.id} className="rounded border p-3">
                <Link className="underline" href={`/teacher/classes/${e.sessionId}`}>
                  {e.localDate}
                </Link>{' '}
                · {progressCategoryLabel(e.category)}: {e.reference} ·{' '}
                {progressStatusLabel(e.status)}
                {e.note && <div className="text-sm text-gray-600">Note: {e.note}</div>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
