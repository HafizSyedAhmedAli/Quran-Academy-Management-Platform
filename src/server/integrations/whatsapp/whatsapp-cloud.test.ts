import { describe, it, expect } from 'vitest';
import { fakeFetch, jsonResponse, networkFailure } from '../fake-fetch';
import { createCloudWhatsappProvider } from './whatsapp-cloud';

const cfg = {
  apiBaseUrl: 'https://graph.example',
  graphVersion: 'v25.0',
  phoneNumberId: '100',
  accessToken: 'secret-token',
};
const input = {
  to: '923001234567',
  templateName: 'monthly_report',
  language: 'en',
  mediaId: 'media-9',
  filename: 'report-ali-khan-2026-11-v1.pdf',
  bodyParams: ['Ali Khan', 'November 2026'],
};
const make = (...responders: Array<() => Response | Promise<Response>>) => {
  const f = fakeFetch(...responders);
  return { ...f, provider: createCloudWhatsappProvider(cfg, f.fetch) };
};

describe('uploadPdf', () => {
  it('posts a multipart upload to the phone number’s media endpoint and returns the media id', async () => {
    const { provider, calls } = make(jsonResponse(200, { id: 'media-9' }));
    const id = await provider.uploadPdf(Buffer.from('%PDF-test'), 'report.pdf');
    expect(id).toBe('media-9');
    expect(calls[0]?.url).toBe('https://graph.example/v25.0/100/media');
    expect(calls[0]?.method).toBe('POST');
    expect(calls[0]?.headers.Authorization).toBe('Bearer secret-token');
    expect(calls[0]?.headers['Content-Type']).toBeUndefined(); // fetch must set the multipart boundary
    const form = calls[0]?.body as FormData;
    expect(form.get('messaging_product')).toBe('whatsapp');
    const file = form.get('file') as File;
    expect(file.type).toBe('application/pdf');
    expect(file.name).toBe('report.pdf');
    expect(await file.text()).toBe('%PDF-test');
  });

  it('fails clearly if no media id comes back', async () => {
    await expect(
      make(jsonResponse(200, {})).provider.uploadPdf(Buffer.from('x'), 'r.pdf'),
    ).rejects.toMatchObject({ kind: 'REJECTED' });
  });
});

describe('sendReportTemplate', () => {
  it('sends a template message with the PDF as a document header and the student and month as body text', async () => {
    const { provider, calls } = make(
      jsonResponse(200, { messaging_product: 'whatsapp', messages: [{ id: 'wamid.XYZ' }] }),
    );
    expect(await provider.sendReportTemplate(input)).toEqual({ messageId: 'wamid.XYZ' });
    expect(calls[0]?.url).toBe('https://graph.example/v25.0/100/messages');
    expect(calls[0]?.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: '923001234567',
      type: 'template',
      template: {
        name: 'monthly_report',
        language: { code: 'en' },
        components: [
          {
            type: 'header',
            parameters: [
              {
                type: 'document',
                document: { id: 'media-9', filename: 'report-ali-khan-2026-11-v1.pdf' },
              },
            ],
          },
          {
            type: 'body',
            parameters: [
              { type: 'text', text: 'Ali Khan' },
              { type: 'text', text: 'November 2026' },
            ],
          },
        ],
      },
    });
  });

  it('maps provider errors without leaking the access token', async () => {
    const graphError = (status: number, code: number, message: string) =>
      jsonResponse(status, { error: { message, type: 'OAuthException', code, fbtrace_id: 'abc' } });
    const run = (r: () => Response | Promise<Response>) =>
      make(r).provider.sendReportTemplate(input);

    await expect(run(graphError(401, 190, 'Error validating access token'))).rejects.toMatchObject({
      kind: 'AUTH_REVOKED',
    });
    await expect(
      run(graphError(400, 132001, 'Template name does not exist')),
    ).rejects.toMatchObject({
      kind: 'REJECTED',
      code: '132001',
      message: expect.stringContaining('Template name does not exist'),
    });
    await expect(run(graphError(500, 1, 'Unknown'))).rejects.toMatchObject({ kind: 'UNAVAILABLE' });
    await expect(run(graphError(429, 80007, 'Rate limit'))).rejects.toMatchObject({
      kind: 'UNAVAILABLE',
    });
    await expect(run(networkFailure())).rejects.toMatchObject({ kind: 'UNAVAILABLE' });
    await run(graphError(400, 100, 'bad')).catch((e: Error) =>
      expect(e.message).not.toContain('secret-token'),
    );
  });

  it('fails clearly if no message id comes back', async () => {
    await expect(
      make(jsonResponse(200, { messages: [] })).provider.sendReportTemplate(input),
    ).rejects.toMatchObject({ kind: 'REJECTED' });
  });
});
