// Auth ka asli kaam: register, login, refresh, logout, change password.
// Rules plan se:
// - Role sirf URL se; admin kabhi register nahi kar sakta.
// - Provider ka account `pending` hota hai, farmer/buyer ka `approved`.
// - Login ka jawab hamesha ek jaisa: "Email or password is incorrect."
// - 5 ghalat koshishon par account 15 minute ke liye lock.
// - Refresh token rotate hota hai; purana dobara aaye to poori family revoke.

import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

import { env } from '../../config/env.js';
import { prisma } from '../../db/prisma.js';
import {
  badRequest,
  conflict,
  forbidden,
  notFound,
  tooManyRequests,
  unauthorized,
} from '../../lib/errors.js';
import { publicUser } from '../../lib/publicUser.js';
import {
  REFRESH_COOKIE,
  hashRefreshToken,
  newRefreshToken,
  refreshCookieOptions,
  refreshExpiryDate,
  signAccessToken,
} from '../../lib/tokens.js';

const SIGNUP_ROLES = ['farmer', 'buyer', 'storage_provider', 'transport_provider'];
const PROVIDER_ROLES = ['storage_provider', 'transport_provider'];

// Test mein hashing tez rakho, warna 20 requests 20 second le jati hain.
const BCRYPT_ROUNDS = env.isTest ? 4 : 12;
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

// Email na milne par bhi is hash se compare karte hain, taake jawab ka waqt
// dekh kar pata na chale ke email maujood hai ya nahi.
const DUMMY_HASH = bcrypt.hashSync('agrinova-dummy-password', BCRYPT_ROUNDS);

async function saveSession(user, req, res, familyId = crypto.randomUUID()) {
  const rawToken = newRefreshToken();

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashRefreshToken(rawToken),
      familyId,
      expiresAt: refreshExpiryDate(),
      userAgent: (req.get('user-agent') || '').slice(0, 255) || null,
      ip: (req.ip || '').slice(0, 45) || null,
    },
  });

  res.cookie(REFRESH_COOKIE, rawToken, refreshCookieOptions());

  return { accessToken: signAccessToken(user), user: publicUser(user) };
}

export async function register(role, data, req, res) {
  if (!SIGNUP_ROLES.includes(role)) {
    throw badRequest('That account type cannot be created here.');
  }

  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) throw conflict('An account with this email already exists.');

  const isProvider = PROVIDER_ROLES.includes(role);
  const passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);

  let user;
  try {
    user = await prisma.user.create({
      data: {
        role,
        email: data.email,
        passwordHash,
        fullName: data.fullName,
        phone: data.phone ?? null,
        province: data.province ?? null,
        district: data.district ?? null,
        tehsil: data.tehsil ?? null,
        village: data.village ?? null,
        address: data.address ?? null,
        farmSize: data.farmSize ?? null,
        landUnit: data.landUnit ?? 'acre',
        soilType: data.soilType ?? null,
        irrigation: data.irrigation ?? null,
        experienceYears: data.experienceYears ?? null,
        businessName: data.businessName ?? null,
        description: data.description ?? null,
        registrationStatus: isProvider ? 'pending' : 'approved',
        active: true,
      },
    });
  } catch (error) {
    // Do requests ne ek hi email saath banayi — DB ka unique index jeeta.
    if (error.code === 'P2002') {
      throw conflict('An account with this email already exists.');
    }
    throw error;
  }

  return saveSession(user, req, res);
}

export async function login(data, req, res) {
  const user = await prisma.user.findUnique({ where: { email: data.email } });

  const passwordOk = await bcrypt.compare(data.password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !passwordOk) {
    if (user) {
      // Ghalat koshish ginti mein lo; 5 par lock. Lock ka waqt guzar chuka ho
      // to ginti phir se shuru.
      const lockExpired = user.lockedUntil && user.lockedUntil <= new Date();
      const failed = (lockExpired ? 0 : user.failedLoginCount) + 1;
      const shouldLock = failed >= MAX_FAILED_LOGINS;

      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: shouldLock ? MAX_FAILED_LOGINS : failed,
          lockedUntil: shouldLock ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000) : null,
        },
      });
    }

    throw unauthorized('Email or password is incorrect.');
  }

  // The lock is checked only after a correct password, so a wrong guess always
  // gets the same generic answer. This stops the 429 response from revealing
  // that an email address exists.
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw tooManyRequests('Too many attempts. Please wait 15 minutes and try again.');
  }

  if (user.active === false) {
    throw forbidden('This account is suspended. Contact the AgriNova support team.');
  }

  const loggedIn = await prisma.user.update({
    where: { id: user.id },
    data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
  });

  return saveSession(loggedIn, req, res);
}

export async function refresh(req, res) {
  // CSRF se bachao: refresh sirf hamari app se aaye, plain form se nahi.
  if (req.get('x-requested-with') !== 'agrinova') {
    throw forbidden('Refresh requests must come from the AgriNova app.');
  }

  const rawToken = req.cookies?.[REFRESH_COOKIE];
  if (!rawToken) throw unauthorized('Please sign in again.');

  const tokenHash = hashRefreshToken(rawToken);
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  const clearCookie = () => res.clearCookie(REFRESH_COOKIE, refreshCookieOptions());

  if (!stored) {
    clearCookie();
    throw unauthorized('Please sign in again.');
  }

  // Purana (already rotated) token dobara aaya = chori ka shak. Poori family band.
  if (stored.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { familyId: stored.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    clearCookie();
    throw unauthorized('Your session has ended. Please sign in again.');
  }

  if (stored.expiresAt <= new Date()) {
    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });
    clearCookie();
    throw unauthorized('Your session has expired. Please sign in again.');
  }

  if (!stored.user || stored.user.active === false) {
    await prisma.refreshToken.updateMany({
      where: { familyId: stored.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    clearCookie();
    throw unauthorized('This account is not active. Please contact support.');
  }

  // Rotation: purana band, naya usi family mein. The update is conditional on
  // the token still being unrevoked, so two requests that arrive at the same
  // moment with the same cookie cannot both win: one rotates, the other is
  // treated as reuse and the whole family is closed.
  const nextRawToken = newRefreshToken();

  const rotated = await prisma.$transaction(async (tx) => {
    const claimed = await tx.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date(), replacedBy: hashRefreshToken(nextRawToken) },
    });
    if (claimed.count === 0) return false;

    await tx.refreshToken.create({
      data: {
        userId: stored.userId,
        tokenHash: hashRefreshToken(nextRawToken),
        familyId: stored.familyId,
        expiresAt: refreshExpiryDate(),
        userAgent: (req.get('user-agent') || '').slice(0, 255) || null,
        ip: (req.ip || '').slice(0, 45) || null,
      },
    });
    return true;
  });

  if (!rotated) {
    await prisma.refreshToken.updateMany({
      where: { familyId: stored.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    clearCookie();
    throw unauthorized('Your session has ended. Please sign in again.');
  }

  res.cookie(REFRESH_COOKIE, nextRawToken, refreshCookieOptions());

  return { accessToken: signAccessToken(stored.user), user: publicUser(stored.user) };
}

export async function logout(req, res) {
  const rawToken = req.cookies?.[REFRESH_COOKIE];

  if (rawToken) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashRefreshToken(rawToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  res.clearCookie(REFRESH_COOKIE, refreshCookieOptions());
}

export async function changePassword(user, currentPassword, newPassword) {
  const currentOk = await bcrypt.compare(currentPassword, user.passwordHash);

  if (!currentOk) {
    throw Object.assign(unauthorized('Your current password is incorrect.'), {
      code: 'WRONG_PASSWORD',
    });
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    // Password badla to har purana refresh token band.
    prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
}

export async function me(user) {
  const fresh = await prisma.user.findUnique({ where: { id: user.id } });
  if (!fresh) throw notFound('User not found.');
  return { user: publicUser(fresh) };
}
