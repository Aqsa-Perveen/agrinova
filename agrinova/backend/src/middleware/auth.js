// Har protected route pehle `requireAuth` se guzarta hai: token check, phir user
// database se load (taake suspend hote hi access band ho jaye), phir role check.

import { prisma } from '../db/prisma.js';
import { forbidden, unauthorized } from '../lib/errors.js';
import { verifyAccessToken } from '../lib/tokens.js';

export async function requireAuth(req, _res, next) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(unauthorized('Please sign in to continue.'));
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    return next(unauthorized('Your session has expired. Please sign in again.'));
  }

  const user = await prisma.user.findUnique({ where: { id: payload.sub } });

  if (!user || user.active === false) {
    return next(unauthorized('This account is not active. Please contact support.'));
  }

  req.user = user;
  next();
}

// Public route par bhi agar user ne token bheja ho to usay pehchaan lo (jaise
// marketplace detail par contact dikhana). Ghalat ya expired token ko yahan
// nazar andaaz karte hain — public page 401 nahi hona chahiye.
export async function optionalAuth(req, _res, next) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next();

  try {
    const payload = verifyAccessToken(token);
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (user && user.active !== false) req.user = user;
  } catch {
    // Token kharab hai — guest ki tarah aage barh jao.
  }

  next();
}

// requireRole('admin') ya requireRole('farmer', 'buyer') — baqi sab 403.
export function requireRole(...roles) {
  return function checkRole(req, _res, next) {
    if (!req.user) return next(unauthorized());

    if (!roles.includes(req.user.role)) {
      return next(forbidden('You are not allowed to do this.'));
    }

    next();
  };
}
