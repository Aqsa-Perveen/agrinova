import { db, newId, save } from './db.js';
import { publicUser } from './authService.js';
import { pushActivity } from './notificationService.js';
import { photosFrom } from '../utils/photos.js';

export const getUser = (id) => publicUser(db.users.find(id));
export const listUsers = () => db.users.all();
export const countUsers = (role) => db.users.where((u) => !role || u.role === role).length;

const PROFILE_FIELDS = [
  'fullName', 'phone', 'province', 'district', 'tehsil', 'village', 'address',
  'farmSize', 'landUnit', 'soilType', 'irrigation', 'experienceYears',
  'businessName', 'description', 'photos',
];

export async function updateProfile(userId, data) {
  const user = db.users.find(userId);
  if (!user) throw new Error('Account not found.');
  const email = String(data.email ?? user.email).trim().toLowerCase();
  if (db.users.where((u) => u.id !== userId && u.email.toLowerCase() === email).length) {
    throw new Error('Another account already uses this email address.');
  }
  const patch = { email };
  for (const key of PROFILE_FIELDS) {
    if (data[key] === undefined) continue;
    patch[key] = key === 'farmSize' || key === 'experienceYears'
      ? (data[key] === '' || data[key] === null ? null : Number(data[key]))
      : key === 'photos' ? photosFrom(data[key]) : data[key];
  }
  const updated = db.users.update(userId, patch); // role is never taken from the form
  pushActivity({ userIds: [userId], title: 'Profile updated', message: `${updated.fullName} updated their profile.`, type: 'user' });
  return publicUser(updated);
}

export async function changePassword(userId, current, next) {
  const user = db.users.find(userId);
  if (!user) throw new Error('Account not found.');
  if (user.password !== current) throw new Error('Your current password is incorrect.');
  if (String(next).length < 6) throw new Error('The new password must be at least 6 characters.');
  db.users.update(userId, { password: next });
  return true;
}

export async function setUserActive(userId, active, adminId) {
  const user = db.users.find(userId);
  if (!user) throw new Error('Account not found.');
  if (user.role === 'admin') throw new Error('Administrator accounts cannot be suspended.');
  const updated = db.users.update(userId, { active });
  pushActivity({
    userIds: [adminId, userId],
    title: active ? 'Account re-activated' : 'Account suspended',
    message: `${user.fullName} (${user.role.replace('_', ' ')}) was ${active ? 're-activated' : 'suspended'} by an administrator.`,
    type: 'user',
  });
  return publicUser(updated);
}

// Lightweight preferences stored separately so they never mix with business data.
export function getPreferences(userId) {
  const defaults = { emailUpdates: true, bookingAlerts: true, marketDigest: false, compact: false };
  try {
    return { ...defaults, ...(JSON.parse(localStorage.getItem(`agrinova.prefs.${userId}`)) ?? {}) };
  } catch {
    return defaults;
  }
}

export function savePreferences(userId, prefs) {
  localStorage.setItem(`agrinova.prefs.${userId}`, JSON.stringify(prefs));
  return prefs;
}

// Used by the admin reports page to link a report back to the reported item.
export function findItem(targetType, targetId) {
  if (targetType === 'harvest') return db.harvests.find(targetId);
  if (targetType === 'service') return db.services.find(targetId);
  if (targetType === 'user') return db.users.find(targetId);
  return null;
}

export const newUserId = () => newId('usr');
export { save };
