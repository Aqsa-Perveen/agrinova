// /api/v1/reports — koi bhi logged-in user shikayat bhej sakta hai.
// Admin ke faisle `/api/v1/admin/reports` par hain.

import { Router } from 'express';

import { requireAuth } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import * as controller from './controller.js';
import { createReportSchema } from './schema.js';

export const reportsRouter = Router();

reportsRouter.use(requireAuth);

reportsRouter.post('/', validateBody(createReportSchema), controller.create);
