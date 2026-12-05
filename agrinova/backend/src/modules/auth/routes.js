// Auth ke routes: /api/v1/auth/...

import { Router } from 'express';

import { requireAuth } from '../../middleware/auth.js';
import { authLimiter } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';
import * as controller from './controller.js';
import { changePasswordSchema, loginSchema, registerSchema } from './schema.js';

export const authRouter = Router();

// Role URL se aata hai: /auth/register/farmer, /auth/register/buyer,
// /auth/register/storage_provider, /auth/register/transport_provider.
// `admin` yahan kabhi nahi.
authRouter.post('/register/:role', authLimiter, validateBody(registerSchema), controller.register);

authRouter.post('/login', authLimiter, validateBody(loginSchema), controller.login);

authRouter.post('/refresh', controller.refresh);

// Logout ko access token ki zaroorat nahi: cookie ho to kaafi hai, taake access
// token expire hone par bhi user logout kar sake.
authRouter.post('/logout', controller.logout);

authRouter.get('/me', requireAuth, controller.me);

authRouter.post(
  '/change-password',
  requireAuth,
  validateBody(changePasswordSchema),
  controller.changePassword,
);
