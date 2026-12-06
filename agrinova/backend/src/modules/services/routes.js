// /api/v1/services aur /api/v1/provider — provider ki listings.
//
// `/mine` aur `/provider/stats` pehle likhne zaroori hain, warna `/:id` unhe
// bhi pakar leta hai.

import { Router } from 'express';

import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import * as controller from './controller.js';
import { createServiceSchema, listQuerySchema, mineQuerySchema, updateServiceSchema } from './schema.js';

const PROVIDERS = ['storage_provider', 'transport_provider'];

export const servicesRouter = Router();

servicesRouter.use(requireAuth);

servicesRouter.get('/mine', requireRole(...PROVIDERS), validateQuery(mineQuerySchema), controller.listMine);

servicesRouter.get('/', requireRole('farmer'), validateQuery(listQuerySchema), controller.list);
servicesRouter.post(
  '/',
  requireRole(...PROVIDERS),
  validateBody(createServiceSchema),
  controller.create,
);

servicesRouter.get('/:id', controller.detail);
servicesRouter.patch(
  '/:id',
  requireRole(...PROVIDERS),
  validateBody(updateServiceSchema),
  controller.update,
);
servicesRouter.delete('/:id', requireRole(...PROVIDERS), controller.remove);
servicesRouter.post('/:id/toggle-availability', requireRole(...PROVIDERS), controller.toggle);

export const providerRouter = Router();

providerRouter.use(requireAuth, requireRole(...PROVIDERS));
providerRouter.get('/stats', controller.stats);
