import { describe, it, expect } from 'vitest';
import {
  manualMeetLinkSchema,
  manualShareSchema,
  sendReportSchema,
  whatsappConsentSchema,
} from './integration-schemas';

describe('whatsappConsentSchema', () => {
  it('accepts opt-in and opt-out with a trimmed optional note', () => {
    expect(
      whatsappConsentSchema.parse({ status: 'OPTED_IN', note: ' said yes in person ' }),
    ).toEqual({
      status: 'OPTED_IN',
      note: 'said yes in person',
    });
    expect(whatsappConsentSchema.parse({ status: 'OPTED_OUT' }).note).toBeNull();
  });
  it('rejects UNKNOWN, other values and long notes', () => {
    expect(whatsappConsentSchema.safeParse({ status: 'UNKNOWN' }).success).toBe(false);
    expect(
      whatsappConsentSchema.safeParse({ status: 'OPTED_IN', note: 'x'.repeat(201) }).success,
    ).toBe(false);
  });
});

describe('manualMeetLinkSchema', () => {
  it('accepts Google Meet links only', () => {
    expect(manualMeetLinkSchema.parse({ url: ' https://meet.google.com/abc-defg-hij ' }).url).toBe(
      'https://meet.google.com/abc-defg-hij',
    );
    expect(
      manualMeetLinkSchema.safeParse({ url: 'https://meet.google.com/abc-defg-hij?authuser=1' })
        .success,
    ).toBe(true);
    for (const url of [
      'http://meet.google.com/abc-defg-hij',
      'https://evil.example/meet.google.com/abc',
      'https://meet.google.com.evil.example/abc',
      'javascript:alert(1)',
      'https://meet.google.com/',
      'https://meet.google.com/abc def',
      '',
    ]) {
      expect(manualMeetLinkSchema.safeParse({ url }).success).toBe(false);
    }
  });
});

describe('sendReportSchema and manualShareSchema', () => {
  const id = '00000000-0000-4000-8000-000000000001';
  it('require a parent id and allow a short note for manual shares', () => {
    expect(sendReportSchema.parse({ parentId: id })).toEqual({ parentId: id });
    expect(sendReportSchema.safeParse({ parentId: 'x' }).success).toBe(false);
    expect(manualShareSchema.parse({ parentId: id, note: ' sent ' })).toEqual({
      parentId: id,
      note: 'sent',
    });
  });
});
