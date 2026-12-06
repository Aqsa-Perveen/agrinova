// /api/v1/bookings — farmer booking maangta hai, provider jawab deta hai.
//
// `/estimate` aur `/mine` pehle likhne zaroori hain, warna `/:id/...` wale
// routes unhe bhi pakar lete.

import { Router } from 'express';

import { requireAuth, requireRole } from '../../middleware/auth.js';
import { bookingLimiter } from '../../middleware/rateLimit.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import * as controller from './controller.js';
import {
  createBookingSchema,
  estimateQuerySchema,
  listQuerySchema,
  respondSchema,
} from './schema.js';

const PROVIDERS = ['storage_provider', 'transport_provider'];

export const bookingsRouter = Router();

bookingsRouter.use(requireAuth);

bookingsRouter.get(
  '/estimate',
  requireRole('farmer'),
  validateQuery(estimateQuerySchema),
  controller.estimate,
);

bookingsRouter.get(
  '/mine',
  requireRole('farmer', ...PROVIDERS),
  validateQuery(listQuerySchema),
  controller.listMine,
);

bookingsRouter.post(
  '/',
  requireRole('farmer'),
  bookingLimiter,
  validateBody(createBookingSchema),
  controller.create,
);

bookingsRouter.post(
  '/:id/respond',
  requireRole(...PROVIDERS),
  validateBody(respondSchema),
  controller.respond,
);

bookingsRouter.post('/:id/complete', requireRole(...PROVIDERS), controller.complete);
bookingsRouter.post('/:id/cancel', requireRole('farmer'), controller.cancel);
