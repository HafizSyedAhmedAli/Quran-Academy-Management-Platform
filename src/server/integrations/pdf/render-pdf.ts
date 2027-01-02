import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';

// Vercel has no system browser or Arabic font, so both are bundled with the function.
async function launchOptions() {
  if (process.env.VERCEL) {
    const { default: serverless } = await import('@sparticuz/chromium');
    return { executablePath: await serverless.executablePath(), args: serverless.args };
  }
  return {
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    // Inside a container Chromium needs these. The page only ever renders our own escaped HTML
    // with JavaScript and all network access disabled.
    args: process.env.CHROMIUM_CONTAINER === '1' ? ['--no-sandbox', '--disable-dev-shm-usage'] : [],
  };
}

async function withArabicFont(html: string): Promise<string> {
  if (!process.env.VERCEL) return html;
  const faces = await Promise.all(
    [400, 700].map(async (weight) => {
      const file = path.join(
        process.cwd(),
        `node_modules/@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-arabic-${weight}-normal.woff2`,
      );
      const data = (await readFile(file)).toString('base64');
      return `@font-face { font-family: ReportArabic; font-weight: ${weight}; src: url(data:font/woff2;base64,${data}); unicode-range: U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF; }`;
    }),
  );
  const style = `<style>${faces.join('')} body { font-family: ReportArabic, Arial, Helvetica, sans-serif; }</style>`;
  return html.replace('</head>', () => `${style}</head>`);
}

/** Renders self-contained HTML to PDF. JavaScript and all network access are disabled. */
export async function renderHtmlToPdf(html: string): Promise<Uint8Array> {
  const browser = await chromium.launch(await launchOptions());
  try {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.route('**/*', (route) => route.abort());
    await page.setContent(await withArabicFont(html), { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    return await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '16mm', bottom: '16mm', left: '14mm', right: '14mm' },
    });
  } finally {
    await browser.close();
  }
}
