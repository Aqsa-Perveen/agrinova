// /api/v1/recommendations — sirf farmer. Pehle ML service, fail hone par
// rules engine. `/model-info` "About this advisor" panel ke liye hai.

import { Router } from 'express';

import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import * as controller from './controller.js';
import { historyQuerySchema, recommendationSchema } from './schema.js';

export const recommendationsRouter = Router();

recommendationsRouter.use(requireAuth, requireRole('farmer'));

recommendationsRouter.get('/mine', validateQuery(historyQuerySchema), controller.mine);
recommendationsRouter.get('/model-info', controller.modelInfo);
recommendationsRouter.post('/', validateBody(recommendationSchema), controller.create);
