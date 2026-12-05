// Harvest form ki validation. Har field ka apna saaf paigham, taake frontend
// seedha form ke neeche dikha sake.

import { z } from 'zod';

import { UNITS } from '../../lib/catalog.js';

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a harvest date')
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Choose a valid harvest date');

const photo = z
  .string()
  .trim()
  .max(500)
  .refine(
    (value) => value.startsWith('/uploads/') || /^https?:\/\//.test(value),
    'Photo must be an uploaded image link.',
  );

const fields = {
  crop: z.string().trim().min(1, 'Choose a crop').max(60),
  quantity: z.coerce
    .number()
    .positive('Enter a quantity greater than zero')
    .max(100_000_000, 'That quantity is too large'),
  unit: z.enum(Object.keys(UNITS), 'Choose a unit (kg, maund or ton)'),
  pricePerUnit: z.coerce
    .number()
    .positive('Enter a price greater than zero')
    .max(100_000_000, 'That price is too large'),
  harvestDate: isoDate,
  province: z.string().trim().min(1, 'Choose a province').max(60),
  district: z.string().trim().min(1, 'Choose a district').max(60),
  village: z.string().trim().max(120).optional().default(''),
  grade: z.enum(['A', 'B', 'C'], 'Grade must be A, B or C').optional().default('A'),
  description: z.string().trim().max(2000, 'Description is too long').optional().default(''),
  photos: z.array(photo).max(6, 'You can add up to 6 photos').optional().default([]),
};

export const createHarvestSchema = z.strictObject({
  ...fields,
  publish: z.boolean().optional().default(false),
});

// PATCH mein sirf wohi field bhejni hoti hai jo badalni hai.
export const updateHarvestSchema = z.strictObject({
  crop: fields.crop.optional(),
  quantity: fields.quantity.optional(),
  unit: fields.unit.optional(),
  pricePerUnit: fields.pricePerUnit.optional(),
  harvestDate: fields.harvestDate.optional(),
  province: fields.province.optional(),
  district: fields.district.optional(),
  village: fields.village,
  grade: fields.grade,
  description: fields.description,
  photos: fields.photos,
});

export const availabilitySchema = z.strictObject({
  availability: z.enum(['available', 'reserved', 'sold'], 'Choose available, reserved or sold'),
});

export const listQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(20),
});
