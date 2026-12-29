import { describe, it, expect } from 'vitest';
import { changePasswordSchema, resetPasswordSchema } from './account-schemas';

describe('changePasswordSchema', () => {
  it('needs the current password and a different new password of at least 10 characters', () => {
    expect(
      changePasswordSchema.safeParse({
        currentPassword: 'old-pass-123',
        newPassword: 'new-pass-1234',
      }).success,
    ).toBe(true);
    expect(
      changePasswordSchema.safeParse({ currentPassword: '', newPassword: 'new-pass-1234' }).success,
    ).toBe(false);
    expect(
      changePasswordSchema.safeParse({ currentPassword: 'old-pass-123', newPassword: 'short' })
        .success,
    ).toBe(false);
    expect(
      changePasswordSchema.safeParse({
        currentPassword: 'same-pass-123',
        newPassword: 'same-pass-123',
      }).success,
    ).toBe(false);
    expect(
      changePasswordSchema.safeParse({ currentPassword: 'a', newPassword: 'x'.repeat(201) })
        .success,
    ).toBe(false);
  });
});

describe('resetPasswordSchema', () => {
  it('enforces the same length rules', () => {
    expect(resetPasswordSchema.safeParse({ password: 'a-new-temp-pass' }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ password: 'short' }).success).toBe(false);
  });
});
