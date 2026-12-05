// Auth ke request shapes. `.strict()` ka matlab: jo field hum nahi jaante usay
// reject kar do (mass-assignment se bachao). `role` kabhi body se nahi aata —
// woh URL se aata hai.

import { z } from 'zod';

// Khaali string ko "field nahi bheja" samjho (HTML forms aisa hi bhejte hain).
const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value === '' ? undefined : value));

const optionalNumber = (min, max, message) =>
  z.preprocess(
    (value) => (value === '' || value === null || value === undefined ? undefined : value),
    z.coerce.number().min(min, message).max(max, message).optional(),
  );

const optionalPhone = z.preprocess(
  (value) => (value === '' || value === null || value === undefined ? undefined : value),
  z
    .string()
    .trim()
    .regex(/^03\d{2}[- ]?\d{7}$/, 'Enter a valid Pakistani mobile number')
    .optional(),
);

const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(255);

const password = z.string().min(8, 'Use at least 8 characters').max(128);

export const registerSchema = z
  .strictObject({
    fullName: z.string().trim().min(2, 'Enter your full name').max(120),
    email,
    password,
    phone: optionalPhone,
    province: optionalText(60),
    district: optionalText(60),
    tehsil: optionalText(60),
    village: optionalText(120),
    address: optionalText(255),
    farmSize: optionalNumber(0.01, 1_000_000, 'Enter a valid farm size'),
    landUnit: z.enum(['acre', 'hectare', 'kanal']).optional(),
    soilType: optionalText(60),
    irrigation: optionalText(60),
    experienceYears: z.preprocess(
      (value) => (value === '' || value === null || value === undefined ? undefined : value),
      z.coerce.number().int().min(0).max(100).optional(),
    ),
    businessName: optionalText(160),
    description: optionalText(2000),
  })
  .strict();

export const loginSchema = z
  .strictObject({
    email,
    password: z.string().min(1, 'Enter your password').max(128),
  })
  .strict();

export const changePasswordSchema = z
  .strictObject({
    currentPassword: z.string().min(1, 'Enter your current password').max(128),
    newPassword: password,
  })
  .strict();
