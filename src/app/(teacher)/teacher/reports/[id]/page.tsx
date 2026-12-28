import Link from 'next/link';
import { getReportSharing } from '@/server/deliveries/delivery-queries';
import { ReportSharingPanel } from '@/features/report-sharing';
import { notFound } from 'next/navigation';
import { requireActor } from '@/server/auth/current-actor';
import { NotFoundError } from '@/server/domain/errors';
import { formatLogDate, monthKey } from '@/server/domain/report-period';
import { formatDuration } from '@/server/domain/report-html';
import { getReportDetail, type ReportDetail } from '@/server/reports/report-queries';
import { attendanceLabel } from '@/entities/attendance';
import { ratingLabel } from '@/entities/report';
import { NewVersionButton, ReportReviewForm } from '@/features/report-management';

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireActor('TEACHER');
  const { id } = await params;

  let detail: ReportDetail;
  try {
    detail = await getReportDetail(actor, id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const { report, student } = detail;
  const sharing = detail.kind === 'finalized' ? await getReportSharing(actor, report.id) : null;

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-8">
      <Link className="underline" href={`/teacher/students/${student.id}/reports`}>
        ← Reports for {student.fullName}
      </Link>
      <h1 className="text-2xl font-semibold">
        {report.label} report for {student.fullName}
      </h1>
      <p>
        Version {report.version} · Status: <span data-testid="report-status">{report.status}</span>
      </p>

      {detail.kind === 'draft' ? (
        <>
          <section className="space-y-2">
            <h2 className="text-xl font-semibold">Facts from your records</h2>
            <p>
              Attendance:{' '}
              {detail.facts.attendance.eligible === 0
                ? 'no eligible classes yet'
                : `${detail.facts.attendance.fraction} (${detail.facts.attendance.percentage}%)`}
            </p>
            <p>
              Teaching time: {formatDuration(detail.facts.teaching.totalMinutes)}
              {detail.facts.teaching.isEstimated ? ' (partly or fully estimated)' : ''}
            </p>
            <p className="text-sm text-gray-600">
              Not counted as absences: {detail.facts.attendance.teacherLeave} teacher leave,{' '}
              {detail.facts.attendance.cancelled} cancelled, {detail.facts.attendance.rescheduled}{' '}
              rescheduled.
            </p>
            <table className="w-full border text-sm">
              <thead>
                <tr>
                  <th className="border p-1 text-left">Date</th>
                  <th className="border p-1 text-left">Attendance</th>
                  <th className="border p-1 text-left">Sabaq Jadeed</th>
                  <th className="border p-1 text-left">Tajweed / Dua</th>
                  <th className="border p-1 text-left">Homework / Remarks</th>
                </tr>
              </thead>
              <tbody>
                {detail.facts.classLog.map((r) => (
                  <tr key={r.date}>
                    <td className="border p-1">{formatLogDate(r.date)}</td>
                    <td className="border p-1">{attendanceLabel(r.attendance)}</td>
                    <td className="border p-1">{r.sabaqJadeed ?? '—'}</td>
                    <td className="border p-1">{r.tajweedDua ?? '—'}</td>
                    <td className="border p-1">{r.homeworkRemarks ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {detail.blockers.length > 0 && (
            <section className="rounded border border-amber-500 p-3">
              <h2 className="font-semibold">Before you can finalize</h2>
              <ul className="list-disc pl-5">
                {detail.blockers.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </section>
          )}

          <ReportReviewForm
            key={JSON.stringify([report.review, report.reviewedSections])}
            reportId={report.id}
            review={report.review}
            reviewedSections={report.reviewedSections}
          />
        </>
      ) : (
        <>
          <p>
            Finalized {detail.snapshot.finalizedAt.slice(0, 10)} · Attendance{' '}
            {detail.snapshot.attendance.fraction}
            {detail.snapshot.attendance.percentage !== null
              ? ` (${detail.snapshot.attendance.percentage}%)`
              : ''}{' '}
            · Rating: {ratingLabel(detail.snapshot.review.overallRating)}
          </p>
          <p>
            <a
              className="underline"
              data-testid="download-pdf"
              href={`/api/reports/${report.id}/pdf`}
            >
              Download PDF
            </a>
          </p>
          <NewVersionButton studentId={student.id} month={monthKey(report.year, report.month)} />
          {sharing && sharing.isLatest && (
            <ReportSharingPanel reportId={report.id} targets={sharing.targets} />
          )}
        </>
      )}
    </main>
  );
}
