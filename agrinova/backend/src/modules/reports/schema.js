// Report banane ki validation — frontend ke createReport wale messages.

import { z } from 'zod';

export const createReportSchema = z.strictObject({
  targetType: z.enum(['harvest', 'service', 'user'], 'Choose what you want to report'),
  targetId: z.string().trim().min(1, 'Choose what you want to report'),
  reason: z
    .string()
    .trim()
    .min(10, 'Please describe the problem in at least 10 characters.')
    .max(2000, 'That description is too long'),
});
