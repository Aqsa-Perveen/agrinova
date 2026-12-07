// Crop advisor ki input validation — ML ki hard limits (ML plan se).
//
// Soil ke chaar fields (nitrogen, phosphorus, potassium, ph) ya to sab hon ya
// sab na hon; aadhe-adhoore 422. Soil type / water / season optional hain,
// kyunke rule engine un ke bagair bhi jawab de sakta hai.

import { z } from 'zod';

const SOIL_FIELDS = [
  ['nitrogen', 'Nitrogen'],
  ['phosphorus', 'Phosphorus'],
  ['potassium', 'Potassium'],
  ['ph', 'pH'],
];

export const recommendationSchema = z
  .strictObject({
    nitrogen: z.coerce.number().min(0, 'Nitrogen must be 0 or more').max(300, 'Nitrogen must be 300 or less').optional(),
    phosphorus: z.coerce.number().min(0, 'Phosphorus must be 0 or more').max(300, 'Phosphorus must be 300 or less').optional(),
    potassium: z.coerce.number().min(0, 'Potassium must be 0 or more').max(300, 'Potassium must be 300 or less').optional(),
    ph: z.coerce.number().min(3, 'pH must be between 3 and 10').max(10, 'pH must be between 3 and 10').optional(),
    temperature: z.coerce.number().min(-5, 'Temperature must be between -5 and 50').max(50, 'Temperature must be between -5 and 50'),
    humidity: z.coerce.number().min(0, 'Humidity must be between 0 and 100').max(100, 'Humidity must be between 0 and 100'),
    rainfall: z.coerce.number().min(0, 'Rainfall must be between 0 and 600').max(600, 'Rainfall must be between 0 and 600'),
    soilType: z.string().trim().max(40, 'Choose a soil type').optional(),
    water: z.string().trim().max(40, 'Choose water availability').optional(),
    season: z.string().trim().max(60, 'Choose a season').optional(),
    // Sirf ML ke log ke liye; jawab par asar nahi.
    district: z.string().trim().max(80).optional(),
  })
  .superRefine((value, ctx) => {
    const present = SOIL_FIELDS.filter(([key]) => value[key] !== undefined);
    if (present.length === 0 || present.length === SOIL_FIELDS.length) return;

    for (const [key, label] of SOIL_FIELDS) {
      if (value[key] === undefined) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `${label} is required when the other soil values are given`,
        });
      }
    }
  });

export const historyQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(20),
});
