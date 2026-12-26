import { getReportStorage, type ReportStorage } from '@/server/integrations/storage/report-storage';

export type ReportDeps = {
  renderPdf: (html: string) => Promise<Uint8Array>;
  storage: ReportStorage;
};

// Chromium is only loaded when a report is actually finalized.
export function defaultReportDeps(): ReportDeps {
  return {
    renderPdf: async (html) =>
      (await import('@/server/integrations/pdf/render-pdf')).renderHtmlToPdf(html),
    storage: getReportStorage(),
  };
}
