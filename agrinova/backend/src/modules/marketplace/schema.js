// Marketplace ke query filters. Sort ki values wohi hain jo frontend bhejta hai.

import { z } from 'zod';

export const listingQuerySchema = z.strictObject({
  q: z.string().trim().max(100).optional().default(''),
  crop: z.string().trim().max(60).optional().default(''),
  category: z.string().trim().max(60).optional().default(''),
  province: z.string().trim().max(60).optional().default(''),
  district: z.string().trim().max(60).optional().default(''),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  sort: z
    .enum(['newest', 'priceAsc', 'priceDesc', 'quantityDesc', 'harvestSoon'])
    .optional()
    .default('newest'),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(20),
});
