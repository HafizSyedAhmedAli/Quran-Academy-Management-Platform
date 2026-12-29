import { describe, it, expect } from 'vitest';
import { computeReportFacts, type FactSession } from './report-facts';
import { escapeHtml, formatDuration, renderReportHtml } from './report-html';
import { buildReportSnapshot } from './report-snapshot';

const day = (date: string, o: Partial<FactSession> = {}): FactSession => ({
  localDate: date,
  startsAt: new Date(`${date}T14:00:00Z`),
  endsAt: new Date(`${date}T14:30:00Z`),
  status: 'COMPLETED',
  actualStart: new Date(`${date}T14:00:00Z`),
  actualEnd: new Date(`${date}T14:30:00Z`),
  attendance: 'PRESENT',
  lesson: { sabaqJadeed: 'Surah Al-Fatihah', tajweedDua: 'Ikhfa', homeworkRemarks: 'Revise 1-3' },
  ...o,
});

function html(opts: { sessions?: FactSession[]; review?: Record<string, string | null> } = {}) {
  const facts = computeReportFacts(opts.sessions ?? [day('2026-11-04')], [], '2026-12-05');
  return renderReportHtml(
    buildReportSnapshot({
      student: { id: '00000000-0000-4000-8000-000000000001', fullName: 'Ali Khan' },
      academyName: 'Quran Academy',
      teacherName: 'Ustadh Ahmed',
      year: 2026,
      month: 11,
      version: 1,
      facts,
      review: {
        quranReading: 'Memorized Al-Fatihah',
        tajweed: 'Ikhfa',
        duasSurahs: null,
        behaviorFocus: 'Attentive',
        teacherComments: 'Good month',
        overallRating: 'A',
        ...opts.review,
      },
      finalizedAt: new Date('2026-12-05T08:00:00Z'),
    }),
  );
}

describe('formatDuration', () => {
  it('formats hours and minutes', () => {
    expect(formatDuration(540)).toBe('9 hours');
    expect(formatDuration(570)).toBe('9 hours 30 minutes');
    expect(formatDuration(61)).toBe('1 hour 1 minute');
    expect(formatDuration(45)).toBe('45 minutes');
    expect(formatDuration(0)).toBe('0 minutes');
  });
});

describe('escapeHtml', () => {
  it('escapes the dangerous characters', () => {
    expect(escapeHtml(`<a href="x">&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;',
    );
  });
});

describe('renderReportHtml', () => {
  it('contains both parts of the report with the key facts', () => {
    const out = html();
    for (const text of [
      'Monthly Parent Report',
      'Daily Class Log',
      'Ali Khan',
      'November 2026',
      'Ustadh Ahmed',
      '1 / 1',
      '100%',
      '30 minutes',
      'Quran Reading',
      'Tajweed',
      'Duas / Surahs',
      'Behavior / Focus',
      'Teacher Comments',
      'A: Excellent',
      'Surah Al-Fatihah',
      'Revise 1-3',
      '4 Nov 2026',
    ]) {
      expect(out).toContain(text);
    }
  });

  it('shows the attendance fraction and percentage', () => {
    const sessions = [
      ...Array.from({ length: 18 }, (_, i) => day(`2026-11-${String(i + 1).padStart(2, '0')}`)),
      ...Array.from({ length: 4 }, (_, i) =>
        day(`2026-11-${String(i + 19).padStart(2, '0')}`, {
          attendance: 'STUDENT_ABSENT',
          lesson: null,
        }),
      ),
    ];
    const out = html({ sessions });
    expect(out).toContain('18 / 22');
    expect(out).toContain('81.82%');
    expect(out).toContain('9 hours');
  });

  it('labels estimated teaching time', () => {
    const estimated = html({
      sessions: [day('2026-11-04', { actualStart: null, actualEnd: null })],
    });
    expect(estimated).toContain('(estimated)');
    const mixed = html({
      sessions: [day('2026-11-04'), day('2026-11-11', { actualStart: null, actualEnd: null })],
    });
    expect(mixed).toContain('includes 1 estimated class');
  });

  it('explains classes that are not counted as absences', () => {
    const out = html({
      sessions: [
        day('2026-11-04'),
        day('2026-11-11', { attendance: 'TEACHER_LEAVE', status: 'CANCELLED', lesson: null }),
      ],
    });
    expect(out).toContain('Not counted as absences');
    expect(out).toContain('Teacher leave');
  });

  it('says so when there are no eligible classes instead of showing 0%', () => {
    const out = html({ sessions: [] });
    expect(out).toContain('No eligible classes');
    expect(out).not.toMatch(/(?<!\d)0%/);
  });

  it('escapes teacher text and keeps line breaks', () => {
    const out = html({ review: { teacherComments: '<script>alert(1)</script>\nSecond line' } });
    expect(out).not.toContain('<script>');
    expect(out).toContain('&lt;script&gt;alert(1)&lt;/script&gt;<br>Second line');
  });

  it('shows a placeholder for an empty section', () => {
    expect(html({ review: { duasSurahs: null } })).toContain('Nothing recorded this month.');
  });

  it('is self-contained: no external resources, no scripts', () => {
    const out = html();
    expect(out).not.toMatch(/<script|<link|https?:\/\//i);
  });
});

describe('class level on the report', () => {
  const render = (classLevel?: string | null) =>
    renderReportHtml(
      buildReportSnapshot({
        student: { id: '00000000-0000-4000-8000-000000000001', fullName: 'Ali Khan', classLevel },
        academyName: 'Quran Academy',
        teacherName: 'Teacher',
        year: 2026,
        month: 11,
        version: 1,
        facts: computeReportFacts([], [], '2026-12-05'),
        review: {
          quranReading: null,
          tajweed: null,
          duasSurahs: null,
          behaviorFocus: null,
          teacherComments: null,
          overallRating: 'B',
        },
        finalizedAt: new Date('2026-12-05T08:00:00Z'),
      }),
    );

  it('shows Class / Level when recorded, escaped, and omits the row otherwise', () => {
    const out = render('Grade 5 <b>');
    expect(out).toContain('Class / Level');
    expect(out).toContain('Grade 5 &lt;b&gt;');
    expect(render(null)).not.toContain('Class / Level');
    expect(render()).not.toContain('Class / Level');
  });

  it('marks free-text boxes for automatic text direction, so Arabic and Urdu align correctly', () => {
    expect(render()).toContain('dir="auto"');
  });
});
