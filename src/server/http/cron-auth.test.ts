import { describe, it, expect } from 'vitest';
import { isAuthorizedCron } from './cron-auth';

const secret = 'a'.repeat(48);

describe('isAuthorizedCron', () => {
  it('accepts only the exact bearer secret', () => {
    expect(isAuthorizedCron(`Bearer ${secret}`, secret)).toBe(true);
    expect(isAuthorizedCron(`Bearer ${secret}x`, secret)).toBe(false);
    expect(isAuthorizedCron(`Bearer ${'b'.repeat(48)}`, secret)).toBe(false);
    expect(isAuthorizedCron(secret, secret)).toBe(false);
    expect(isAuthorizedCron(`Basic ${secret}`, secret)).toBe(false);
    expect(isAuthorizedCron(null, secret)).toBe(false);
  });

  it('never authorizes when the secret is missing or too short to be safe', () => {
    expect(isAuthorizedCron('Bearer ', '')).toBe(false);
    expect(isAuthorizedCron('Bearer short', 'short')).toBe(false);
    expect(isAuthorizedCron(`Bearer ${secret}`, undefined)).toBe(false);
  });
});
