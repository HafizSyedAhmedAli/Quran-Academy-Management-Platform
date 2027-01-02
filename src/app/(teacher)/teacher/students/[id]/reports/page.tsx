import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireActor } from '@/server/auth/current-actor';
import { NotFoundError } from '@/server/domain/errors';
import { localDateOf } from '@/server/domain/local-date';
import { monthKey, previousMonth } from '@/server/domain/report-period';
import { listReportsForStudent } from '@/server/reports/report-queries';
import { getStudentDetail, type StudentDetail } from '@/server/students/teacher-queries';
import { OpenReportForm } from '@/features/report-management';
import { APP_TIMEZONE } from '@/shared/config/app';
import { StudentPage } from '../../../../_components/student-page';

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
  const prev = previousMonth(localDateOf(new Date(), APP_TIMEZONE));

  return (
    <StudentPage
      back={{ href: `/teacher/students/${student.id}`, label: student.fullName }}
      title={`Monthly reports for ${student.fullName}`}
    >
      <OpenReportForm studentId={student.id} defaultMonth={monthKey(prev.year, prev.month)} />
      {reports.length === 0 ? (
        <p>No reports yet.</p>
      ) : (
        <ul className="space-y-2">
          {reports.map((r) => (
            <li key={r.id} data-testid="report-item">
              <Link className="underline" href={`/teacher/reports/${r.id}`}>
                {r.label} · version {r.version}
              </Link>{' '}
              · {r.status}
            </li>
          ))}
        </ul>
      )}
    </StudentPage>
  );
}
