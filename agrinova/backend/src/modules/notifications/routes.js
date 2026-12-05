// /api/v1/notifications aur /api/v1/activities — har logged-in user apni list
// dekhta hai (admin ko activities mein sab dikhti hain).

import { Router } from 'express';

import { requireAuth } from '../../middleware/auth.js';
import { validateQuery } from '../../middleware/validate.js';
import * as controller from './controller.js';
import { listQuerySchema } from './schema.js';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

notificationsRouter.get('/', validateQuery(listQuerySchema), controller.list);
notificationsRouter.get('/unread-count', controller.unreadCount);
notificationsRouter.post('/read-all', controller.markAllRead);
notificationsRouter.post('/:id/read', controller.markRead);
notificationsRouter.delete('/', controller.clearAll);

export const activitiesRouter = Router();

activitiesRouter.use(requireAuth);
activitiesRouter.get('/', validateQuery(listQuerySchema), controller.listActivities);
