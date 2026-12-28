import { IntegrationError } from '../errors';

export type SendTemplateInput = {
  to: string;
  templateName: string;
  language: string;
  mediaId: string;
  filename: string;
  bodyParams: string[];
};

export interface WhatsappProvider {
  uploadPdf(bytes: Uint8Array, filename: string): Promise<string>;
  sendReportTemplate(input: SendTemplateInput): Promise<{ messageId: string }>;
}

type GraphError = { error?: { message?: string; code?: number } };

export function createCloudWhatsappProvider(
  cfg: { apiBaseUrl: string; graphVersion: string; phoneNumberId: string; accessToken: string },
  fetchImpl: typeof fetch = fetch,
): WhatsappProvider {
  const base = `${cfg.apiBaseUrl}/${cfg.graphVersion}/${cfg.phoneNumberId}`;

  async function post(path: string, init: RequestInit & { json?: unknown }): Promise<Response> {
    const { json, ...rest } = init;
    const headers: Record<string, string> = { Authorization: `Bearer ${cfg.accessToken}` };
    if (json !== undefined) headers['Content-Type'] = 'application/json';
    try {
      return await fetchImpl(`${base}${path}`, {
        method: 'POST',
        ...rest,
        headers,
        ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
      });
    } catch {
      throw new IntegrationError('UNAVAILABLE', 'Could not reach WhatsApp. Try again in a moment.');
    }
  }

  async function failFrom(res: Response): Promise<never> {
    const body = (await res.json().catch(() => ({}))) as GraphError;
    const code = body.error?.code !== undefined ? String(body.error.code) : String(res.status);
    if (res.status === 401 || body.error?.code === 190) {
      throw new IntegrationError(
        'AUTH_REVOKED',
        'The WhatsApp access token is invalid or expired.',
        code,
      );
    }
    if (res.status === 429 || res.status >= 500) {
      throw new IntegrationError(
        'UNAVAILABLE',
        'WhatsApp is temporarily unavailable. Try again in a moment.',
        code,
      );
    }
    throw new IntegrationError(
      'REJECTED',
      `WhatsApp rejected the request: ${body.error?.message ?? res.status}`,
      code,
    );
  }

  return {
    async uploadPdf(bytes, filename) {
      const form = new FormData();
      form.append('messaging_product', 'whatsapp');
      form.append('file', new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }), filename);
      const res = await post('/media', { body: form });
      if (!res.ok) return failFrom(res);
      const body = (await res.json().catch(() => ({}))) as { id?: string };
      if (!body.id)
        throw new IntegrationError(
          'REJECTED',
          'WhatsApp did not return a media id for the upload.',
        );
      return body.id;
    },

    async sendReportTemplate(input) {
      const res = await post('/messages', {
        json: {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: input.to,
          type: 'template',
          template: {
            name: input.templateName,
            language: { code: input.language },
            components: [
              {
                type: 'header',
                parameters: [
                  { type: 'document', document: { id: input.mediaId, filename: input.filename } },
                ],
              },
              {
                type: 'body',
                parameters: input.bodyParams.map((text) => ({ type: 'text', text })),
              },
            ],
          },
        },
      });
      if (!res.ok) return failFrom(res);
      const body = (await res.json().catch(() => ({}))) as { messages?: { id?: string }[] };
      const messageId = body.messages?.[0]?.id;
      if (!messageId)
        throw new IntegrationError('REJECTED', 'WhatsApp did not return a message id.');
      return { messageId };
    },
  };
}
