import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

export const DELIVERY_STATUSES = ['PENDING', 'SENT', 'DELIVERED', 'READ', 'FAILED'] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];
export type ProviderStatus = 'sent' | 'delivered' | 'read' | 'failed';
export type Consent = 'UNKNOWN' | 'OPTED_IN' | 'OPTED_OUT';

/** The new delivery status for a provider event, or null if the event must be ignored. */
export function applyStatusEvent(
  current: DeliveryStatus,
  incoming: ProviderStatus,
): DeliveryStatus | null {
  if (current === 'FAILED') return null;
  if (incoming === 'sent') return current === 'PENDING' ? 'SENT' : null;
  if (incoming === 'delivered')
    return current === 'PENDING' || current === 'SENT' ? 'DELIVERED' : null;
  if (incoming === 'read') return current === 'READ' ? null : 'READ';
  return current === 'PENDING' || current === 'SENT' ? 'FAILED' : null; // incoming === 'failed'
}

export type StatusEvent = {
  eventKey: string;
  messageId: string;
  status: ProviderStatus;
  occurredAt: Date | null;
  errorCode: string | null;
  errorMessage: string | null;
};

const KNOWN: readonly string[] = ['sent', 'delivered', 'read', 'failed'];

const statusItem = z.object({
  id: z.string().min(1),
  status: z.string(),
  timestamp: z.union([z.string(), z.number()]).optional(),
  errors: z
    .array(
      z.object({
        code: z.union([z.number(), z.string()]).optional(),
        title: z.string().optional(),
        message: z.string().optional(),
        error_data: z.object({ details: z.string().optional() }).optional(),
      }),
    )
    .optional(),
});

const truncate = (s: string) => s.slice(0, 300);

/** Every status update in a webhook body. Anything that is not a recognised status is skipped. */
export function parseStatusWebhook(payload: unknown): StatusEvent[] {
  const events: StatusEvent[] = [];
  const entries = (payload as { entry?: unknown } | null)?.entry;
  if (!Array.isArray(entries)) return events;

  for (const entry of entries) {
    const changes = (entry as { changes?: unknown } | null)?.changes;
    if (!Array.isArray(changes)) continue;
    for (const change of changes) {
      const statuses = (change as { value?: { statuses?: unknown } } | null)?.value?.statuses;
      if (!Array.isArray(statuses)) continue;
      for (const raw of statuses) {
        const parsed = statusItem.safeParse(raw);
        if (!parsed.success || !KNOWN.includes(parsed.data.status)) continue;
        const { id, status, timestamp, errors } = parsed.data;
        const seconds = timestamp === undefined ? NaN : Number(timestamp);
        const first = errors?.[0];
        const detail = [first?.title ?? first?.message, first?.error_data?.details]
          .filter(Boolean)
          .join(' - ');
        events.push({
          eventKey: `${id}:${status}:${timestamp ?? ''}`,
          messageId: id,
          status: status as ProviderStatus,
          occurredAt: Number.isFinite(seconds) ? new Date(seconds * 1000) : null,
          errorCode: first?.code !== undefined ? String(first.code) : null,
          errorMessage: detail ? truncate(detail) : null,
        });
      }
    }
  }
  return events;
}

/** Meta signs the raw request body: X-Hub-Signature-256 = sha256=<HMAC-SHA256 hex with the app secret>. */
export function verifyMetaSignature(
  secret: string,
  rawBody: string,
  header: string | null,
): boolean {
  if (!header || !header.startsWith('sha256=')) return false;
  const expected = createHmac('sha256', secret).update(rawBody, 'utf8').digest();
  const given = Buffer.from(header.slice('sha256='.length), 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** The subscription handshake: echo hub.challenge only for a subscribe request with our verify token. */
export function verifyWhatsappChallenge(
  params: URLSearchParams,
  verifyToken: string,
): string | null {
  const challenge = params.get('hub.challenge');
  if (
    params.get('hub.mode') !== 'subscribe' ||
    params.get('hub.verify_token') !== verifyToken ||
    !challenge
  ) {
    return null;
  }
  return challenge;
}

export function sendBlocker(i: {
  configured: boolean;
  isLatest: boolean;
  whatsappNumber: string | null;
  consent: Consent;
  existingStatus: DeliveryStatus | null;
}): string | null {
  if (!i.configured) return 'WhatsApp is not configured';
  if (!i.isLatest) return 'A newer version of this report exists';
  if (!i.whatsappNumber) return 'No WhatsApp number';
  if (i.consent !== 'OPTED_IN') return 'No WhatsApp opt-in recorded';
  if (i.existingStatus !== null && i.existingStatus !== 'FAILED') return 'Already sent';
  return null;
}

export const toWhatsappRecipient = (e164: string): string => e164.replace(/\D/g, '');

export const buildManualWhatsappLink = (e164: string, text: string): string =>
  `https://wa.me/${toWhatsappRecipient(e164)}?text=${encodeURIComponent(text)}`;
