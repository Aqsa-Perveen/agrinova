// Admin ke filters aur faisle ki validation.

import { z } from 'zod';

const page = z.coerce.number().int().min(1).optional().default(1);
const pageSize = z.coerce.number().int().min(1).max(50).optional().default(20);

export const usersQuerySchema = z.strictObject({
  page,
  pageSize,
  role: z
    .enum(['farmer', 'buyer', 'storage_provider', 'transport_provider', 'admin'])
    .optional(),
  q: z.string().trim().max(120).optional(),
  active: z.enum(['true', 'false']).optional(),
  registrationStatus: z.enum(['pending', 'approved', 'rejected']).optional(),
});

export const setActiveSchema = z.strictObject({
  active: z.boolean({ message: 'Choose active or suspended' }),
});

export const reviewSchema = z.strictObject({
  decision: z.enum(['approved', 'rejected'], 'Choose approved or rejected'),
  note: z.string().trim().max(1000, 'Note is too long').optional().default(''),
});

export const registrationsQuerySchema = z.strictObject({
  page,
  pageSize,
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
});

export const serviceListingsQuerySchema = z.strictObject({
  page,
  pageSize,
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
  kind: z.enum(['storage', 'transport']).optional(),
});

// Phase 7 ke filters.
export const harvestsQuerySchema = z.strictObject({
  page,
  pageSize,
  status: z.enum(['draft', 'published', 'sold']).optional(),
});

export const takeDownSchema = z.strictObject({
  reason: z.string().trim().max(1000, 'Reason is too long').optional().default(''),
});

export const adminBookingsQuerySchema = z.strictObject({
  page,
  pageSize,
  status: z.enum(['pending', 'accepted', 'rejected', 'completed', 'cancelled']).optional(),
  kind: z.enum(['storage', 'transport']).optional(),
});

export const adminInquiriesQuerySchema = z.strictObject({
  page,
  pageSize,
  status: z.enum(['pending', 'accepted', 'declined', 'withdrawn']).optional(),
});

export const activityQuerySchema = z.strictObject({ page, pageSize });

export const reportsQuerySchema = z.strictObject({
  page,
  pageSize,
  status: z.enum(['open', 'resolved', 'dismissed']).optional(),
});

export const reviewReportSchema = z.strictObject({
  status: z.enum(['resolved', 'dismissed'], 'Choose resolved or dismissed'),
  note: z.string().trim().max(1000, 'Note is too long').optional().default(''),
});
