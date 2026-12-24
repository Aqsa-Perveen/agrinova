// Real authentication against the backend.
//
// The refresh token is an httpOnly cookie the browser sends automatically. The
// access token is kept in memory by api.js, so a page refresh asks
// /auth/refresh (once) and then /auth/me — that is why the session survives.
import { request, setToken, refreshSession } from './api.js';
import { ROLES, DEMO_PASSWORD } from '../config/constants.js';

const ALLOWED_SIGNUP = [ROLES.FARMER, ROLES.BUYER, ROLES.STORAGE, ROLES.TRANSPORT];

export const DEMO_ACCOUNTS = [
  { role: ROLES.FARMER, email: 'farmer@agrinova.demo', label: 'Farmer' },
  { role: ROLES.STORAGE, email: 'storage@agrinova.demo', label: 'Storage' },
  { role: ROLES.TRANSPORT, email: 'transport@agrinova.demo', label: 'Transport' },
  { role: ROLES.BUYER, email: 'buyer@agrinova.demo', label: 'Buyer' },
  { role: ROLES.ADMIN, email: 'admin@agrinova.demo', label: 'Admin' },
];

let cachedUser = null;
let loaded = false;
let loading = null;

export const publicUser = (user) => {
  if (!user) return null;
  const rest = { ...user };
  delete rest.password;
  delete rest.passwordHash;
  return rest;
};

const remember = (session) => {
  if (session?.accessToken) setToken(session.accessToken);
  cachedUser = session?.user ?? null;
  loaded = true;
  return cachedUser;
};

// Keep the in-memory session user in step after a profile update so the header
// and every page see the new name straight away, without a reload.
export const updateCachedUser = (user) => {
  if (user && cachedUser) cachedUser = publicUser({ ...cachedUser, ...user });
  return cachedUser;
};

export async function login(email, password) {
  try {
    const session = await request('/auth/login', {
      method: 'POST',
      auth: false,
      body: { email: String(email).trim(), password },
    });
    return { ok: true, user: remember(session) };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

export async function loginAsDemo(role) {
  const account = DEMO_ACCOUNTS.find((a) => a.role === role);
  if (!account) return { ok: false, error: 'Unknown demo role.' };
  return login(account.email, DEMO_PASSWORD);
}

export async function register(role, data) {
  if (!ALLOWED_SIGNUP.includes(role)) return { ok: false, error: 'That account type cannot be created here.' };
  // Only fields the backend accepts; `confirm` and anything else is dropped.
  const body = {
    fullName: data.fullName,
    email: data.email,
    password: data.password,
    phone: data.phone,
    province: data.province,
    district: data.district,
    tehsil: data.tehsil,
    village: data.village,
    address: data.address,
    farmSize: data.farmSize,
    landUnit: data.landUnit,
    soilType: data.soilType,
    irrigation: data.irrigation,
    experienceYears: data.experienceYears,
    businessName: data.businessName,
    description: data.description,
  };
  try {
    const session = await request(`/auth/register/${role}`, { method: 'POST', auth: false, body });
    return { ok: true, user: remember(session) };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

// Called by the router on every navigation. The first call restores the
// session, all later calls read the in-memory cache (no network).
export async function getCurrentUser() {
  if (loaded) return cachedUser;
  if (loading) return loading;
  loading = (async () => {
    try {
      // If the access token is gone after a refresh, the cookie restores it.
      if (!(await refreshSession())) {
        cachedUser = null;
      } else {
        const data = await request('/auth/me');
        cachedUser = data.user;
      }
    } catch {
      cachedUser = null;
    } finally {
      loaded = true;
      loading = null;
    }
    return cachedUser;
  })();
  return loading;
}

export const logout = async () => {
  try { await request('/auth/logout', { method: 'POST', auth: false }); } catch { /* cookie already gone */ }
  setToken(null);
  cachedUser = null;
  loaded = true;
};

export const getSessionId = () => cachedUser?.id ?? null;
export { publicUser as toPublicUser };
