// Profile, preferences and admin user management.
import { request, getAll } from './api.js';
import { getCurrentUser, updateCachedUser } from './authService.js';

// There is no GET /users/:id on purpose. Pages only ever ask for the signed-in
// account, so the cached /auth/me user is the right answer.
export const getUser = async () => getCurrentUser();

// Admin list. `role` filters on the server; the page filters client-side too.
export const listUsers = async (filters = {}) => getAll('/admin/users', filters);

const COUNT_KEYS = {
  farmer: 'farmers',
  buyer: 'buyers',
  storage_provider: 'storage',
  transport_provider: 'transport',
  admin: 'admins',
};

export async function countUsers(role) {
  const overview = await request('/admin/overview');
  if (!role) return overview.counts.users;
  return overview.counts[COUNT_KEYS[role]] ?? 0;
}

const PROFILE_FIELDS = [
  'fullName', 'email', 'phone', 'province', 'district', 'tehsil', 'village', 'address',
  'farmSize', 'landUnit', 'soilType', 'irrigation', 'experienceYears',
  'businessName', 'description',
];

export async function updateProfile(_userId, data) {
  const body = {};
  for (const key of PROFILE_FIELDS) {
    if (data[key] !== undefined) body[key] = data[key];
  }
  const result = await request('/users/me', { method: 'PATCH', body });
  updateCachedUser(result.user);
  return result.user;
}

export async function changePassword(_userId, current, next) {
  await request('/auth/change-password', {
    method: 'POST',
    body: { currentPassword: current, newPassword: next },
  });
  return true;
}

export async function setUserActive(userId, active) {
  return request(`/admin/users/${userId}/active`, { method: 'PATCH', body: { active } });
}

export async function getPreferences() {
  const { preferences } = await request('/users/me/preferences');
  return {
    emailUpdates: Boolean(preferences?.emailUpdates ?? true),
    bookingAlerts: Boolean(preferences?.bookingAlerts ?? true),
    marketDigest: Boolean(preferences?.marketDigest ?? false),
    compact: Boolean(preferences?.compact ?? false),
  };
}

export async function savePreferences(_userId, prefs) {
  const { preferences } = await request('/users/me/preferences', { method: 'PUT', body: prefs });
  return preferences;
}
