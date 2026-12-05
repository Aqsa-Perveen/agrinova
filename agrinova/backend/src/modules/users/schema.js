// Profile update ka schema. Sirf yeh fields badal sakte hain — role, active,
// registrationStatus, email verification waghaira yahan nahi hain, is liye
// `.strict()` unhe 422 kar deta hai.

import { z } from 'zod';

const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value === '' ? '' : value));

const optionalNumber = (min, max, message) =>
  z.preprocess(
    (value) => (value === '' || value === null || value === undefined ? undefined : value),
    z.coerce.number().min(min, message).max(max, message).optional(),
  );

export const updateProfileSchema = z
  .strictObject({
    fullName: z.string().trim().min(2, 'Enter your full name').max(120).optional(),
    email: z.string().trim().toLowerCase().email('Enter a valid email address').max(255).optional(),
    phone: z
      .preprocess(
        (value) => (value === '' || value === null || value === undefined ? undefined : value),
        z
          .string()
          .trim()
          .regex(/^03\d{2}[- ]?\d{7}$/, 'Enter a valid Pakistani mobile number')
          .optional(),
      )
      .optional(),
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

export const preferencesSchema = z
  .strictObject({
    emailUpdates: z.boolean().optional(),
    bookingAlerts: z.boolean().optional(),
    marketDigest: z.boolean().optional(),
    compact: z.boolean().optional(),
  })
  .strict();
