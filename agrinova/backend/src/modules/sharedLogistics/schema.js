// Shared logistics ki validation. Plan key server banata hai, is liye yahan
// sirf response ka jawab check hota hai.

import { z } from 'zod';

export const respondSchema = z.strictObject({
  response: z.enum(['accepted', 'declined'], 'Choose accepted or declined'),
});
