import { chromium } from 'playwright';

/** Renders self-contained HTML to PDF. JavaScript and all network access are disabled. */
export async function renderHtmlToPdf(html: string): Promise<Uint8Array> {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    // Inside a container Chromium needs these. The page only ever renders our own escaped HTML
    // with JavaScript and all network access disabled.
    args: process.env.CHROMIUM_CONTAINER === '1' ? ['--no-sandbox', '--disable-dev-shm-usage'] : [],
  });
  try {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.route('**/*', (route) => route.abort());
    await page.setContent(html, { waitUntil: 'load' });
    return await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '16mm', bottom: '16mm', left: '14mm', right: '14mm' },
    });
  } finally {
    await browser.close();
  }
}
