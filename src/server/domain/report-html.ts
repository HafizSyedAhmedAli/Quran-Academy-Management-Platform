import type { AttendanceStatus } from './class-rules';
import { formatLogDate } from './report-period';
import { RATING_LABELS } from './report-rules';
import type { ReportSnapshot } from './report-snapshot';

const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: 'Present',
  STUDENT_ABSENT: 'Student absent',
  TEACHER_LEAVE: 'Teacher leave',
  CANCELLED: 'Cancelled',
  RESCHEDULED: 'Rescheduled',
};

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);

export function formatDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? 'hour' : 'hours'}`);
  if (minutes > 0 || hours === 0) parts.push(`${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`);
  return parts.join(' ');
}

const text = (value: string | null): string =>
  value && value.trim() !== '' ? escapeHtml(value).replace(/\r?\n/g, '<br>') : '';

const cell = (value: string | null): string => text(value) || '&mdash;';

const STYLE = `
  @page { size: A4; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 12px; line-height: 1.45; margin: 0; }
  h1 { font-size: 20px; margin: 0 0 2px; }
  h2 { font-size: 16px; margin: 18px 0 8px; border-bottom: 2px solid #111; padding-bottom: 3px; }
  h3 { font-size: 13px; margin: 14px 0 4px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #999; padding: 5px 7px; text-align: left; vertical-align: top; }
  th { background: #eee; }
  .meta th { width: 28%; }
  .box { border: 1px solid #bbb; padding: 7px 9px; min-height: 18px; }
  .note { color: #444; font-size: 11px; margin-top: 6px; }
  .rating { font-size: 14px; font-weight: bold; margin-top: 12px; }
  .footer { color: #555; font-size: 10px; margin-top: 16px; }
  .break { page-break-before: always; }
`;

export function renderReportHtml(s: ReportSnapshot): string {
  const a = s.attendance;
  const t = s.teaching;

  const attendance =
    a.eligible === 0
      ? 'No eligible classes this month'
      : `${a.fraction} classes (${a.percentage}%)`;

  const notCounted = [
    a.teacherLeave > 0 ? `${a.teacherLeave} teacher leave` : '',
    a.cancelled > 0 ? `${a.cancelled} cancelled` : '',
    a.rescheduled > 0 ? `${a.rescheduled} rescheduled` : '',
  ].filter(Boolean);

  const estimate = !t.isEstimated
    ? ''
    : t.actualMinutes > 0
      ? ` (includes ${t.estimatedSessions} estimated ${t.estimatedSessions === 1 ? 'class' : 'classes'})`
      : ' (estimated)';

  const section = (title: string, value: string | null) =>
    `<h3>${escapeHtml(title)}</h3><div class="box" dir="auto">${text(value) || '<em>Nothing recorded this month.</em>'}</div>`;

  const rows =
    s.classLog.length === 0
      ? '<tr><td colspan="4"><em>No classes recorded this month.</em></td></tr>'
      : s.classLog
          .map((r) =>
            r.attendance === 'PRESENT'
              ? `<tr><td>${escapeHtml(formatLogDate(r.date))}</td><td dir="auto">${cell(r.sabaqJadeed)}</td><td dir="auto">${cell(r.tajweedDua)}</td><td dir="auto">${cell(r.homeworkRemarks)}</td></tr>`
              : `<tr><td>${escapeHtml(formatLogDate(r.date))}</td><td colspan="3" dir="auto"><em>${escapeHtml(ATTENDANCE_LABELS[r.attendance])}</em></td></tr>`,
          )
          .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(`Monthly Parent Report - ${s.student.fullName} - ${s.period.label}`)}</title>
<style>${STYLE}</style>
</head>
<body>
<h1>${escapeHtml(s.academyName)}</h1>
<h2>Monthly Parent Report</h2>
<table class="meta">
  <tr><th>Student</th><td>${escapeHtml(s.student.fullName)}</td></tr>
  ${s.student.classLevel ? `<tr><th>Class / Level</th><td>${escapeHtml(s.student.classLevel)}</td></tr>` : ''}
  <tr><th>Month</th><td>${escapeHtml(s.period.label)}</td></tr>
  <tr><th>Teacher</th><td>${escapeHtml(s.teacherName)}</td></tr>
  <tr><th>Attendance</th><td>${escapeHtml(attendance)}</td></tr>
  <tr><th>Teaching time</th><td>${escapeHtml(formatDuration(t.totalMinutes) + estimate)}</td></tr>
</table>
${notCounted.length > 0 ? `<p class="note">Not counted as absences: ${escapeHtml(notCounted.join(', '))}.</p>` : ''}
${section('Quran Reading', s.review.quranReading)}
${section('Tajweed', s.review.tajweed)}
${section('Duas / Surahs', s.review.duasSurahs)}
${section('Behavior / Focus', s.review.behaviorFocus)}
${section('Teacher Comments', s.review.teacherComments)}
<p class="rating">Overall Rating: ${s.review.overallRating}: ${RATING_LABELS[s.review.overallRating]}</p>
<div class="break"></div>
<h2>Daily Class Log</h2>
<table>
  <thead><tr><th>Date</th><th>Sabaq Jadeed</th><th>Tajweed / Dua</th><th>Homework / Remarks</th></tr></thead>
  <tbody>${rows}</tbody>
</table>
<p class="footer">Report version ${s.version} &middot; ${escapeHtml(s.period.label)}</p>
</body>
</html>`;
}
