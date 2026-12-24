// Access token (JWT) aur refresh token ke helpers.
//
// Access token: 15 minute, JSON mein jata hai, frontend ise sirf memory mein
// rakhta hai. Refresh token: 64 random bytes, httpOnly cookie mein, database
// mein sirf uska HMAC hash. Token chori ho jaye to DB se pata chalta hai.

import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

import { env } from '../config/env.js';

export const ACCESS_TOKEN_TTL = '15m';
export const REFRESH_TOKEN_DAYS = 7;
export const REFRESH_COOKIE = 'agrinova_refresh';

export const signAccessToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, env.JWT_ACCESS_SECRET, {
    expiresIn: ACCESS_TOKEN_TTL,
    issuer: 'agrinova',
  });

export const verifyAccessToken = (token) =>
  jwt.verify(token, env.JWT_ACCESS_SECRET, { issuer: 'agrinova' });

export const newRefreshToken = () => crypto.randomBytes(64).toString('hex');

// Refresh token DB mein plain nahi rakhte. Secret ki wajah se DB leak hone par
// bhi token dobara nahi ban sakta.
export const hashRefreshToken = (token) =>
  crypto.createHmac('sha256', env.JWT_REFRESH_SECRET).update(token).digest('hex');

export const refreshCookieOptions = () => ({
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  // Production is often a static frontend on one host and the API on another.
  // That is cross-site, so the cookie needs SameSite=None with Secure. Locally
  // (HTTP) keep Strict. CSRF is handled by the required X-Requested-With header.
  sameSite: env.COOKIE_SECURE ? 'none' : 'strict',
  path: '/api/v1/auth',
  maxAge: REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
});

export const refreshExpiryDate = () =>
  new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);
