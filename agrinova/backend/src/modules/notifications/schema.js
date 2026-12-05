// Notifications aur activities ki list ke liye pagination.

import { z } from 'zod';

export const listQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(20),
});
