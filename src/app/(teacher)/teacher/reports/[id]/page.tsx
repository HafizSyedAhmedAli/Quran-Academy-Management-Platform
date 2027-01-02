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
import { SiteShell } from '../../../../_site/site-shell';
import { Icon, panel } from '../../../_components/teacher-page';

const INFO = 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 11v6M12 7.500v.100';
const cell = 'border border-emerald-400/30 p-2.5 text-left align-top';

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
    <SiteShell>
      <div className="themed relative z-10 w-full max-w-3xl space-y-6">
        <header className="rise space-y-3">
          <Link className="inline-block text-[#e6c158] hover:underline" href="/teacher">
            ← Back to Dashboard
          </Link>
          <div className="flex items-start gap-4">
            <Icon d="M6 3h8l5 5v13H6V3Zm8 0v5h5M9 12h7M9 16h7" className="size-14 text-[#e6c158]" />
            <div className="min-w-0">
              <h1 className="font-serif text-3xl font-bold break-words sm:text-4xl">
                {report.label} report for <em className="text-[#e6c158]">{student.fullName}</em>
              </h1>
              <p className="mt-1">
                Version {report.version} · Status:{' '}
                <span
                  data-testid="report-status"
                  className="rounded-full bg-[#e6c158] px-2.5 py-0.5 text-xs font-bold text-[#06281b]"
                >
                  {report.status}
                </span>
              </p>
            </div>
          </div>
        </header>

        {detail.kind === 'draft' ? (
          <ReportReviewForm
            key={JSON.stringify([report.review, report.reviewedSections])}
            reportId={report.id}
            review={report.review}
            reviewedSections={report.reviewedSections}
            panelClassName={panel}
          >
            <section className="space-y-4">
              <h2 className="flex items-center gap-3 font-serif text-xl font-semibold text-[#e6c158]">
                <Icon d={INFO} /> Facts from your records
              </h2>
              <div className="grid gap-4 border-b border-white/20 pb-4 sm:grid-cols-2 sm:divide-x sm:divide-white/20">
                <div className="flex gap-4">
                  <Icon
                    d="M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h1M12 14h1"
                    className="size-9 text-[#e6c158]"
                  />
                  <p>
                    <span className="block font-semibold">Attendance</span>
                    {detail.facts.attendance.eligible === 0
                      ? 'no eligible classes yet'
                      : `${detail.facts.attendance.fraction} (${detail.facts.attendance.percentage}%)`}
                  </p>
                </div>
                <div className="flex gap-4 sm:pl-6">
                  <Icon
                    d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l4 2"
                    className="size-9 text-[#e6c158]"
                  />
                  <p>
                    <span className="block font-semibold">Teaching time</span>
                    {formatDuration(detail.facts.teaching.totalMinutes)}
                    {detail.facts.teaching.isEstimated ? ' (partly or fully estimated)' : ''}
                  </p>
                </div>
              </div>
              <p className="flex gap-3 text-sm text-white/70">
                <Icon d={INFO} className="size-5 text-[#e6c158]" />
                <span>
                  Not counted as absences: {detail.facts.attendance.teacherLeave} teacher leave,{' '}
                  {detail.facts.attendance.cancelled} cancelled,{' '}
                  {detail.facts.attendance.rescheduled} rescheduled.
                </span>
              </p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[34rem] border-collapse text-sm">
                  <thead>
                    <tr>
                      <th className={cell}>Date</th>
                      <th className={cell}>Attendance</th>
                      <th className={cell}>Sabaq Jadeed</th>
                      <th className={cell}>Tajweed / Dua</th>
                      <th className={cell}>Homework / Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.facts.classLog.map((r) => (
                      <tr key={r.date}>
                        <td className={cell}>{formatLogDate(r.date)}</td>
                        <td className={cell}>{attendanceLabel(r.attendance)}</td>
                        <td className={cell}>{r.sabaqJadeed ?? '—'}</td>
                        <td className={cell}>{r.tajweedDua ?? '—'}</td>
                        <td className={cell}>{r.homeworkRemarks ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {detail.blockers.length > 0 && (
              <section className="flex gap-4 rounded-2xl border border-[#e6c158] bg-[#e6c158]/10 p-4">
                <Icon
                  d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.500.600.500 1.100.500 1.100h6s0-.500.500-1.100A6 6 0 0 0 12 3Z"
                  className="size-9 text-[#e6c158]"
                />
                <div>
                  <h2 className="font-serif text-lg font-semibold text-[#e6c158]">
                    Before you can finalize
                  </h2>
                  <ul className="list-disc pl-5 text-sm">
                    {detail.blockers.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>
              </section>
            )}
          </ReportReviewForm>
        ) : (
          <div className={`space-y-6 ${panel}`}>
            <p>
              Finalized {detail.snapshot.finalizedAt.slice(0, 10)} · Attendance{' '}
              {detail.snapshot.attendance.fraction}
              {detail.snapshot.attendance.percentage !== null
                ? ` (${detail.snapshot.attendance.percentage}%)`
                : ''}{' '}
              · Rating: {ratingLabel(detail.snapshot.review.overallRating)}
            </p>
            <section>
              <a data-testid="download-pdf" href={`/api/reports/${report.id}/pdf`}>
                Download PDF
              </a>
            </section>
            <NewVersionButton studentId={student.id} month={monthKey(report.year, report.month)} />
            {sharing && sharing.isLatest && (
              <ReportSharingPanel reportId={report.id} targets={sharing.targets} />
            )}
          </div>
        )}
      </div>
    </SiteShell>
  );
}
