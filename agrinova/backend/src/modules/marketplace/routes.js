// /api/v1/marketplace — public listing search, detail aur stats.
// Detail par login zaroori nahi, lekin agar token ho to farmer ka contact
// dikhane ke liye user load hota hai (optionalAuth).

import { Router } from 'express';

import { optionalAuth } from '../../middleware/auth.js';
import { validateQuery } from '../../middleware/validate.js';
import * as controller from './controller.js';
import { listingQuerySchema } from './schema.js';

export const marketplaceRouter = Router();

marketplaceRouter.get('/listings', validateQuery(listingQuerySchema), controller.list);
marketplaceRouter.get('/listings/:id', optionalAuth, controller.detail);
marketplaceRouter.get('/stats', controller.stats);
