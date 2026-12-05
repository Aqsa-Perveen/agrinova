// /api/v1/inquiries — buyer inquiry bhejta hai, farmer jawab deta hai.

import { Router } from 'express';

import { requireAuth, requireRole } from '../../middleware/auth.js';
import { inquiryLimiter } from '../../middleware/rateLimit.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import * as controller from './controller.js';
import { createInquirySchema, listQuerySchema, respondSchema } from './schema.js';

export const inquiriesRouter = Router();

inquiriesRouter.use(requireAuth);

// /mine pehle, warna `/:id/...` wale routes isay bhi pakar lete.
inquiriesRouter.get(
  '/mine',
  requireRole('farmer', 'buyer'),
  validateQuery(listQuerySchema),
  controller.listMine,
);

inquiriesRouter.post(
  '/',
  requireRole('buyer'),
  inquiryLimiter,
  validateBody(createInquirySchema),
  controller.create,
);

inquiriesRouter.patch(
  '/:id/respond',
  requireRole('farmer'),
  validateBody(respondSchema),
  controller.respond,
);

inquiriesRouter.post('/:id/withdraw', requireRole('buyer'), controller.withdraw);
