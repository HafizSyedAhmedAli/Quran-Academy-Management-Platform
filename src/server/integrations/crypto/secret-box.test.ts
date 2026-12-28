import { describe, it, expect } from 'vitest';
import { randomBytes } from 'node:crypto';
import { decryptSecret, encryptSecret } from './secret-box';

const key = randomBytes(32);

describe('secret box (AES-256-GCM)', () => {
  it('round-trips a secret and never contains the plaintext', () => {
    const encrypted = encryptSecret('1//refresh-token-value', key);
    expect(encrypted).not.toContain('refresh-token-value');
    expect(decryptSecret(encrypted, key)).toBe('1//refresh-token-value');
  });

  it('uses a fresh IV every time', () => {
    expect(encryptSecret('same', key)).not.toBe(encryptSecret('same', key));
  });

  it('rejects the wrong key, tampered data and malformed input', () => {
    const encrypted = encryptSecret('secret', key);
    expect(() => decryptSecret(encrypted, randomBytes(32))).toThrow();

    const parts = encrypted.split('.');
    const data = parts[3] ?? '';
    parts[3] = (data[0] === 'A' ? 'B' : 'A') + data.slice(1);
    expect(() => decryptSecret(parts.join('.'), key)).toThrow();

    expect(() => decryptSecret('garbage', key)).toThrow();
    expect(() => decryptSecret('v2.a.b.c', key)).toThrow();
  });

  it('rejects a key of the wrong length', () => {
    expect(() => encryptSecret('x', randomBytes(16))).toThrow();
  });
});
