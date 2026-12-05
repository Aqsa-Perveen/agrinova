// Inquiry form aur jawab ki validation. Paigham wahi jo frontend form ke
// neeche dikhte hain.

import { z } from 'zod';

export const createInquirySchema = z.strictObject({
  harvestId: z.string().trim().min(1, 'Choose a listing'),
  quantity: z.coerce
    .number()
    .positive('Enter the quantity you want to buy')
    .max(100_000_000, 'That quantity is too large'),
  offeredPrice: z.coerce
    .number()
    .positive('Enter your offered price')
    .max(100_000_000, 'That price is too large'),
  message: z.string().trim().max(2000, 'Message is too long').optional().default(''),
});

export const respondSchema = z.strictObject({
  status: z.enum(['accepted', 'declined'], 'Choose accepted or declined'),
  reply: z.string().trim().max(1000, 'Reply is too long').optional().default(''),
});

export const listQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(20),
  status: z.enum(['pending', 'accepted', 'declined', 'withdrawn']).optional(),
});
