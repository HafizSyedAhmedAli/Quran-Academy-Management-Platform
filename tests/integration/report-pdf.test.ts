import { describe, it, expect } from 'vitest';
import { computeReportFacts } from '@/server/domain/report-facts';
import { renderReportHtml } from '@/server/domain/report-html';
import { buildReportSnapshot } from '@/server/domain/report-snapshot';
import { renderHtmlToPdf } from '@/server/integrations/pdf/render-pdf';

const magic = (pdf: Uint8Array) => Buffer.from(pdf.subarray(0, 5)).toString();

describe('PDF rendering (real Chromium)', () => {
  it('renders HTML to a PDF', async () => {
    const pdf = await renderHtmlToPdf('<html><body><h1>Test</h1></body></html>');
    expect(magic(pdf)).toBe('%PDF-');
    expect(pdf.byteLength).toBeGreaterThan(1000);
  }, 60_000);

  it('renders a full monthly report', async () => {
    const html = renderReportHtml(
      buildReportSnapshot({
        student: { id: '00000000-0000-4000-8000-000000000001', fullName: 'Ali Khan' },
        academyName: 'Quran Academy',
        teacherName: 'Teacher',
        year: 2026,
        month: 11,
        version: 1,
        facts: computeReportFacts([], [], '2026-12-05'),
        review: {
          quranReading: 'Al-Fatihah\n<b>not bold</b>',
          tajweed: null,
          duasSurahs: null,
          behaviorFocus: 'Attentive',
          teacherComments: 'Good',
          overallRating: 'A',
        },
        finalizedAt: new Date('2026-12-05T08:00:00Z'),
      }),
    );
    const pdf = await renderHtmlToPdf(html);
    expect(magic(pdf)).toBe('%PDF-');
  }, 60_000);
});
