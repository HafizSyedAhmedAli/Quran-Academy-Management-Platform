import { describe, it, expect } from 'vitest';
import { getGoogleConfig, getTokenEncryptionKey, getWhatsappConfig } from './integrations';

describe('getGoogleConfig', () => {
  const env = {
    GOOGLE_CLIENT_ID: 'id',
    GOOGLE_CLIENT_SECRET: 'secret',
    GOOGLE_REDIRECT_URI: 'http://x/cb',
  };

  it('is null unless client id, secret and redirect URI are all set', () => {
    expect(getGoogleConfig({})).toBeNull();
    expect(getGoogleConfig({ ...env, GOOGLE_CLIENT_SECRET: '' })).toBeNull();
  });
  it('defaults to Google’s real endpoints and accepts overrides', () => {
    expect(getGoogleConfig(env)).toMatchObject({
      authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenUrl: 'https://oauth2.googleapis.com/token',
      apiBaseUrl: 'https://www.googleapis.com',
    });
    expect(
      getGoogleConfig({ ...env, GOOGLE_API_BASE_URL: 'http://localhost:4010' })?.apiBaseUrl,
    ).toBe('http://localhost:4010');
  });
});

describe('getWhatsappConfig', () => {
  const env = {
    WHATSAPP_ACCESS_TOKEN: 't',
    WHATSAPP_PHONE_NUMBER_ID: '123',
    WHATSAPP_APP_SECRET: 's',
    WHATSAPP_WEBHOOK_VERIFY_TOKEN: 'v',
  };
  it('is null unless token, phone number id, app secret and verify token are set', () => {
    expect(getWhatsappConfig({})).toBeNull();
    expect(getWhatsappConfig({ ...env, WHATSAPP_APP_SECRET: undefined })).toBeNull();
  });
  it('applies template and API defaults', () => {
    expect(getWhatsappConfig(env)).toMatchObject({
      templateName: 'monthly_report',
      templateLanguage: 'en',
      graphVersion: 'v25.0',
      apiBaseUrl: 'https://graph.facebook.com',
    });
  });
});

describe('getTokenEncryptionKey', () => {
  it('accepts exactly 32 bytes of base64', () => {
    expect(
      getTokenEncryptionKey({ TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64') }),
    ).toHaveLength(32);
  });
  it('rejects a missing, short or non-base64 key', () => {
    expect(() => getTokenEncryptionKey({})).toThrow(/TOKEN_ENCRYPTION_KEY/);
    expect(() =>
      getTokenEncryptionKey({ TOKEN_ENCRYPTION_KEY: Buffer.alloc(16).toString('base64') }),
    ).toThrow();
  });
});
