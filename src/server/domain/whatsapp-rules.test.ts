import { describe, it, expect } from 'vitest';
import { createHmac } from 'node:crypto';
import {
  applyStatusEvent,
  buildManualWhatsappLink,
  parseStatusWebhook,
  sendBlocker,
  toWhatsappRecipient,
  verifyMetaSignature,
  verifyWhatsappChallenge,
} from './whatsapp-rules';

describe('applyStatusEvent (statuses only move forward)', () => {
  it.each([
    ['PENDING', 'sent', 'SENT'],
    ['PENDING', 'delivered', 'DELIVERED'],
    ['SENT', 'delivered', 'DELIVERED'],
    ['SENT', 'read', 'READ'],
    ['DELIVERED', 'read', 'READ'],
    ['PENDING', 'read', 'READ'],
    ['SENT', 'failed', 'FAILED'],
    ['PENDING', 'failed', 'FAILED'],
  ] as const)('%s + %s -> %s', (current, incoming, expected) => {
    expect(applyStatusEvent(current, incoming)).toBe(expected);
  });

  it.each([
    ['SENT', 'sent'],
    ['DELIVERED', 'sent'],
    ['READ', 'sent'],
    ['READ', 'delivered'],
    ['READ', 'read'],
    ['DELIVERED', 'delivered'],
    ['DELIVERED', 'failed'],
    ['READ', 'failed'],
    ['FAILED', 'sent'],
    ['FAILED', 'delivered'],
    ['FAILED', 'read'],
    ['FAILED', 'failed'],
  ] as const)('%s + %s is ignored', (current, incoming) => {
    expect(applyStatusEvent(current, incoming)).toBeNull();
  });
});

describe('parseStatusWebhook', () => {
  const payload = {
    object: 'whatsapp_business_account',
    entry: [
      {
        id: '1',
        changes: [
          {
            field: 'messages',
            value: {
              messaging_product: 'whatsapp',
              statuses: [
                {
                  id: 'wamid.A',
                  status: 'delivered',
                  timestamp: '1764921600',
                  recipient_id: '923001234567',
                },
                {
                  id: 'wamid.B',
                  status: 'failed',
                  timestamp: '1764921700',
                  errors: [
                    {
                      code: 131026,
                      title: 'Message undeliverable',
                      error_data: { details: 'Not a WhatsApp user' },
                    },
                  ],
                },
                { id: 'wamid.C', status: 'played', timestamp: '1764921800' },
                { status: 'sent' },
              ],
            },
          },
          { field: 'messages', value: { messages: [{ from: '9230', type: 'text' }] } },
        ],
      },
      {
        id: '2',
        changes: [
          {
            field: 'messages',
            value: { statuses: [{ id: 'wamid.D', status: 'read', timestamp: '1764921900' }] },
          },
        ],
      },
    ],
  };

  it('extracts every status from every entry and change, ignoring other statuses and malformed items', () => {
    const events = parseStatusWebhook(payload);
    expect(events.map((e) => [e.messageId, e.status])).toEqual([
      ['wamid.A', 'delivered'],
      ['wamid.B', 'failed'],
      ['wamid.D', 'read'],
    ]);
  });

  it('converts the unix timestamp and builds a stable event key', () => {
    const [first] = parseStatusWebhook(payload);
    expect(first?.occurredAt?.toISOString()).toBe('2025-12-05T08:00:00.000Z');
    expect(first?.eventKey).toBe('wamid.A:delivered:1764921600');
  });

  it('summarizes failure details without raw payloads', () => {
    const failed = parseStatusWebhook(payload)[1];
    expect(failed).toMatchObject({
      errorCode: '131026',
      errorMessage: 'Message undeliverable - Not a WhatsApp user',
    });
  });

  it('returns nothing for payloads that are not status updates', () => {
    expect(parseStatusWebhook(null)).toEqual([]);
    expect(parseStatusWebhook({})).toEqual([]);
    expect(parseStatusWebhook({ entry: 'x' })).toEqual([]);
  });
});

describe('verifyMetaSignature', () => {
  const secret = 'app-secret';
  const body = '{"entry":[]}';
  const sign = (b: string, s = secret) =>
    'sha256=' + createHmac('sha256', s).update(b).digest('hex');

  it('accepts a correct signature over the raw body', () => {
    expect(verifyMetaSignature(secret, body, sign(body))).toBe(true);
  });
  it('rejects wrong secrets, changed bodies and malformed or missing headers', () => {
    expect(verifyMetaSignature(secret, body, sign(body, 'other'))).toBe(false);
    expect(verifyMetaSignature(secret, body + ' ', sign(body))).toBe(false);
    expect(verifyMetaSignature(secret, body, null)).toBe(false);
    expect(verifyMetaSignature(secret, body, 'sha1=abc')).toBe(false);
    expect(verifyMetaSignature(secret, body, 'sha256=zzzz')).toBe(false);
    expect(verifyMetaSignature(secret, body, 'sha256=')).toBe(false);
  });
});

describe('verifyWhatsappChallenge', () => {
  const params = (o: Record<string, string>) => new URLSearchParams(o);
  it('echoes the challenge only for a subscribe request with the right token', () => {
    expect(
      verifyWhatsappChallenge(
        params({ 'hub.mode': 'subscribe', 'hub.verify_token': 't', 'hub.challenge': '123' }),
        't',
      ),
    ).toBe('123');
    expect(
      verifyWhatsappChallenge(
        params({ 'hub.mode': 'subscribe', 'hub.verify_token': 'bad', 'hub.challenge': '123' }),
        't',
      ),
    ).toBeNull();
    expect(
      verifyWhatsappChallenge(
        params({ 'hub.mode': 'other', 'hub.verify_token': 't', 'hub.challenge': '123' }),
        't',
      ),
    ).toBeNull();
    expect(
      verifyWhatsappChallenge(params({ 'hub.mode': 'subscribe', 'hub.verify_token': 't' }), 't'),
    ).toBeNull();
  });
});

describe('sendBlocker', () => {
  const ok = {
    configured: true,
    isLatest: true,
    whatsappNumber: '+923001234567',
    consent: 'OPTED_IN',
    existingStatus: null,
  } as const;
  it('allows a normal send, and a retry after a failure', () => {
    expect(sendBlocker(ok)).toBeNull();
    expect(sendBlocker({ ...ok, existingStatus: 'FAILED' })).toBeNull();
  });
  it('names the first problem', () => {
    expect(sendBlocker({ ...ok, configured: false })).toMatch(/not configured/);
    expect(sendBlocker({ ...ok, isLatest: false })).toMatch(/newer version/);
    expect(sendBlocker({ ...ok, whatsappNumber: null })).toMatch(/number/);
    expect(sendBlocker({ ...ok, consent: 'UNKNOWN' })).toMatch(/opt-in/);
    expect(sendBlocker({ ...ok, consent: 'OPTED_OUT' })).toMatch(/opt-in/);
    expect(sendBlocker({ ...ok, existingStatus: 'SENT' })).toBe('Already sent');
    expect(sendBlocker({ ...ok, existingStatus: 'READ' })).toBe('Already sent');
  });
});

describe('manual WhatsApp links', () => {
  it('uses digits only and encodes the message', () => {
    expect(toWhatsappRecipient('+92 300 1234567')).toBe('923001234567');
    expect(buildManualWhatsappLink('+923001234567', "Ali's report & more")).toBe(
      "https://wa.me/923001234567?text=Ali's%20report%20%26%20more",
    );
  });
});
