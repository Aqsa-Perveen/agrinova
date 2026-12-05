import { Router } from 'express';

import { requireAuth } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import * as controller from './controller.js';
import { preferencesSchema, updateProfileSchema } from './schema.js';

export const usersRouter = Router();

usersRouter.patch('/me', requireAuth, validateBody(updateProfileSchema), controller.updateMe);

usersRouter.get('/me/preferences', requireAuth, controller.getPreferences);
usersRouter.put('/me/preferences', requireAuth, validateBody(preferencesSchema), controller.updatePreferences);
