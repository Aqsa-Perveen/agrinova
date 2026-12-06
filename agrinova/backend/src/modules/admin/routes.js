// /api/v1/admin — sirf admin role. Har route se pehle `requireAuth` +
// `requireRole('admin')`, is liye koi aur role 403 paye ga.

import { Router } from 'express';

import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import * as controller from './controller.js';
import {
  registrationsQuerySchema,
  reviewSchema,
  serviceListingsQuerySchema,
  setActiveSchema,
  usersQuerySchema,
} from './schema.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));

adminRouter.get('/overview', controller.overview);

adminRouter.get('/users', validateQuery(usersQuerySchema), controller.users);
adminRouter.patch('/users/:id/active', validateBody(setActiveSchema), controller.setActive);

adminRouter.get('/registrations', validateQuery(registrationsQuerySchema), controller.registrations);
adminRouter.post(
  '/registrations/:userId/review',
  validateBody(reviewSchema),
  controller.reviewRegistration,
);

adminRouter.get(
  '/service-listings',
  validateQuery(serviceListingsQuerySchema),
  controller.serviceListings,
);
adminRouter.post(
  '/service-listings/:id/review',
  validateBody(reviewSchema),
  controller.reviewServiceListing,
);
