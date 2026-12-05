// /api/v1/harvests — farmer apni harvests manage karta hai.

import { Router } from 'express';

import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import * as controller from './controller.js';
import {
  availabilitySchema,
  createHarvestSchema,
  listQuerySchema,
  updateHarvestSchema,
} from './schema.js';

export const harvestsRouter = Router();

harvestsRouter.use(requireAuth);

// /mine aur /summary pehle, warna `/harvests/:id` unhe bhi pakar leta hai.
harvestsRouter.get('/mine', requireRole('farmer'), validateQuery(listQuerySchema), controller.listMine);
harvestsRouter.get('/summary', requireRole('farmer'), controller.summary);

harvestsRouter.post('/', requireRole('farmer'), validateBody(createHarvestSchema), controller.create);

harvestsRouter.get('/:id', controller.getOne);

harvestsRouter.patch(
  '/:id',
  requireRole('farmer'),
  validateBody(updateHarvestSchema),
  controller.update,
);
harvestsRouter.delete('/:id', requireRole('farmer'), controller.remove);

harvestsRouter.post('/:id/publish', requireRole('farmer'), controller.publish);
harvestsRouter.post('/:id/unpublish', requireRole('farmer'), controller.unpublish);
harvestsRouter.patch(
  '/:id/availability',
  requireRole('farmer'),
  validateBody(availabilitySchema),
  controller.availability,
);
