// /api/v1/shared-logistics — sirf farmer. Plan response pehle server par
// save nahi hota tha (localStorage mein tha), ab database mein hai.

import { Router } from 'express';

import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import * as controller from './controller.js';
import { respondSchema } from './schema.js';

export const sharedLogisticsRouter = Router();

sharedLogisticsRouter.use(requireAuth, requireRole('farmer'));

sharedLogisticsRouter.get('/plans', controller.plans);
sharedLogisticsRouter.post(
  '/plans/:planKey/respond',
  validateBody(respondSchema),
  controller.respond,
);
