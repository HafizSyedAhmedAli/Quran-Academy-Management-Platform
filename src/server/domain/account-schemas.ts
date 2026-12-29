import { z } from 'zod';

const newPassword = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .max(200, 'Password is too long');

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password').max(200),
    newPassword,
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    message: 'Choose a new password that is different from the current one',
  });

export const resetPasswordSchema = z.object({ password: newPassword });
