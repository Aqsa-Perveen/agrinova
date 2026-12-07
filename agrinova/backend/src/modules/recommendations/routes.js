// /api/v1/recommendations — sirf farmer. Abhi engine rules hai; Phase 9 mein
// ML service pehle try hogi aur fail hone par yehi rules chalenge.

import { Router } from 'express';

import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import * as controller from './controller.js';
import { historyQuerySchema, recommendationSchema } from './schema.js';

export const recommendationsRouter = Router();

recommendationsRouter.use(requireAuth, requireRole('farmer'));

recommendationsRouter.get('/mine', validateQuery(historyQuerySchema), controller.mine);
recommendationsRouter.post('/', validateBody(recommendationSchema), controller.create);
