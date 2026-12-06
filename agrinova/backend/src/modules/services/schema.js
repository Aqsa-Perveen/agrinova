// Service listing form ki validation.
//
// Kind (storage ya transport) URL/body se nahi, balke user ke role se aati hai.
// Is liye yahan har field ka basic type check hai, aur "storage ke liye yeh
// lazmi hai" wala check service.js mein `validateService` karta hai — bilkul
// frontend ke `providerService.validateService` ki tarah, wahi paigham ke saath.

import { z } from 'zod';

import { CROP_NAMES } from '../../lib/catalog.js';

const photo = z
  .string()
  .trim()
  .max(500)
  .refine(
    (value) => value.startsWith('/uploads/') || /^https?:\/\//.test(value),
    'Photo must be an uploaded image link.',
  );

const listOf = (max, message) =>
  z.array(z.string().trim().min(1).max(60)).max(max, message).optional();

const fields = {
  title: z.string().trim().min(1, 'Enter a service title').max(160, 'Title is too long'),
  province: z.string().trim().min(1, 'Choose a province').max(60),
  district: z.string().trim().min(1, 'Choose a district').max(60),

  capacityKg: z.coerce
    .number()
    .positive('Enter total capacity')
    .max(100_000_000, 'That capacity is too large'),

  storageType: z.string().trim().max(60).optional(),
  availableCapacityKg: z.coerce
    .number()
    .min(0, 'Available capacity cannot be negative')
    .max(100_000_000, 'That capacity is too large')
    .optional(),
  pricePerKgPerMonth: z.coerce
    .number()
    .positive('Enter a monthly price')
    .max(1_000_000, 'That price is too large')
    .optional(),

  vehicleType: z.string().trim().max(60).optional(),
  baseFee: z.coerce
    .number()
    .min(0, 'Enter a base fee')
    .max(1_000_000, 'That fee is too large')
    .optional(),
  pricePerKm: z.coerce
    .number()
    .positive('Enter a price per km')
    .max(1_000_000, 'That price is too large')
    .optional(),

  supportedCrops: z
    .array(z.enum(CROP_NAMES, 'Choose a crop from the list'))
    .max(20, 'You can pick up to 20 crops')
    .optional(),
  facilities: listOf(20, 'Too many facilities'),
  transportTypes: listOf(20, 'Too many transport types'),
  serviceAreas: listOf(60, 'Too many service areas'),

  description: z.string().trim().max(2000, 'Description is too long').optional(),
  photos: z.array(photo).max(6, 'You can add up to 6 photos').optional(),
};

export const createServiceSchema = z.strictObject(fields);

// PATCH mein sirf badalne wali fields aati hain.
export const updateServiceSchema = z.strictObject(
  Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value.optional()])),
);

export const listQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(20),
  kind: z.enum(['storage', 'transport'], 'Choose storage or transport').optional(),
  crop: z.string().trim().max(60).optional(),
  district: z.string().trim().max(60).optional(),
});

export const mineQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(20),
});
