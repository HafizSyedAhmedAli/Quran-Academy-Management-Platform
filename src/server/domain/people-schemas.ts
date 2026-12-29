import { z } from 'zod';
import { isValidLocalDate } from './local-date';

const fullName = z.string().trim().min(1, 'Name is required').max(120, 'Name is too long');

const phoneNumber = (message: string) =>
  z
    .string()
    .max(40, message)
    .optional()
    .transform((v) => (v ?? '').replace(/[\s\-()]/g, ''))
    .refine((v) => v === '' || /^\+[1-9]\d{7,14}$/.test(v), { message })
    .transform((v) => (v === '' ? null : v));

const whatsappNumber = phoneNumber(
  'WhatsApp number must be in international format, e.g. +923001234567',
);
const phone = phoneNumber('Phone number must be in international format, e.g. +923001234567');

// Optional profile fields: omitted = leave unchanged, blank or null = clear.
const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .nullish()
    .transform((v) => (v === undefined ? undefined : v || null));

const optionalDate = z
  .string()
  .trim()
  .nullish()
  .refine((v) => !v || isValidLocalDate(v), { message: 'Enter a valid date (YYYY-MM-DD)' })
  .transform((v) => (v === undefined ? undefined : v || null));

const profileFields = {
  classLevel: optionalText(60, 'Class / level is too long'),
  joinedOn: optionalDate,
  dateOfBirth: optionalDate,
};

export const studentCreateSchema = z.object({ fullName, ...profileFields });

export const studentUpdateSchema = z
  .object({ fullName: fullName.optional(), isActive: z.boolean().optional(), ...profileFields })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: 'Nothing to update' });

export const parentCreateSchema = z.object({
  fullName,
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
  whatsappNumber,
  phone,
  password: z.string().min(10, 'Password must be at least 10 characters').max(200),
});

// Replaces the contact fields: an omitted or blank number clears it.
export const parentUpdateSchema = z.object({ fullName, whatsappNumber, phone });

export const parentActiveSchema = z.object({ isActive: z.boolean() });
