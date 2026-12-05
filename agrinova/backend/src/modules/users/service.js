// Profile aur notification preferences.

import { prisma } from '../../db/prisma.js';
import { conflict } from '../../lib/errors.js';
import { publicUser } from '../../lib/publicUser.js';

export async function updateProfile(user, data) {
  // Email badal rahe hain to pehle check karo ke kisi aur ka nahi hai.
  if (data.email && data.email !== user.email) {
    const taken = await prisma.user.findUnique({ where: { email: data.email } });
    if (taken) throw conflict('An account with this email already exists.');
  }

  try {
    const updated = await prisma.user.update({ where: { id: user.id }, data });
    return publicUser(updated);
  } catch (error) {
    if (error.code === 'P2002') {
      throw conflict('An account with this email already exists.');
    }
    throw error;
  }
}

export async function getPreferences(userId) {
  const preferences = await prisma.userPreference.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });

  return preferences;
}

export async function savePreferences(userId, data) {
  const preferences = await prisma.userPreference.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });

  return preferences;
}
