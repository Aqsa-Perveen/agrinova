// Booking form ki validation. Paigham wahi jo frontend ke validateBooking
// mein likhe hain, taake user ko bilkul wohi line dikhe.
//
// Yahan sirf "shakal" check hoti hai (number hai ya nahi, date ki shakal).
// Kind ke hisaab se rules (storage vs transport) service.js mein lagte hain,
// kyunke un ke liye service ka record chahiye.

import { z } from 'zod';

const dateOnly = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date');

export const estimateQuerySchema = z.strictObject({
  serviceId: z.string().trim().min(1, 'Choose a service'),
  quantityKg: z.coerce
    .number()
    .positive('Enter the quantity in kg')
    .max(100_000_000, 'That quantity is too large'),
  durationMonths: z.coerce.number().int().positive().max(120).optional(),
  distanceKm: z.coerce.number().positive().max(100_000).optional(),
});

export const createBookingSchema = z.strictObject({
  serviceId: z.string().trim().min(1, 'Choose a service'),
  crop: z.string().trim().min(1, 'Choose a crop').max(60, 'Choose a crop'),
  quantityKg: z.coerce
    .number()
    .positive('Enter the quantity in kg')
    .max(100_000_000, 'That quantity is too large'),
  date: dateOnly,
  durationMonths: z.coerce.number().int().positive().max(120).optional(),
  pickupLocation: z.string().trim().max(120, 'Pickup location is too long').optional(),
  destination: z.string().trim().max(120, 'Destination is too long').optional(),
  distanceKm: z.coerce.number().positive().max(100_000).optional(),
  // Shared logistics plan se aane wali booking — optional.
  sharedPlanKey: z.string().trim().max(64).optional(),
});

export const respondSchema = z.strictObject({
  status: z.enum(['accepted', 'rejected'], 'Choose accepted or rejected'),
  note: z.string().trim().max(1000, 'Note is too long').optional().default(''),
});

export const listQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(20),
  status: z.enum(['pending', 'accepted', 'rejected', 'completed', 'cancelled']).optional(),
});
