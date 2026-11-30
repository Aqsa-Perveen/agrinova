// Simulated authentication. Never use real passwords here - this is a demo.
import { db } from './db.js';
import { ROLES, PASSWORD } from '../config/constants.js';

const SESSION_KEY = 'agrinova.session';
const ALLOWED_SIGNUP = [ROLES.FARMER, ROLES.BUYER, ROLES.STORAGE, ROLES.TRANSPORT];

const publicUser = (user) => {
  if (!user) return null;
  const { password, ...rest } = user;
  return rest;
};

export const DEMO_ACCOUNTS = [
  { role: ROLES.FARMER, email: 'farmer@agrinova.demo', label: 'Farmer' },
  { role: ROLES.STORAGE, email: 'storage@agrinova.demo', label: 'Storage' },
  { role: ROLES.TRANSPORT, email: 'transport@agrinova.demo', label: 'Transport' },
  { role: ROLES.BUYER, email: 'buyer@agrinova.demo', label: 'Buyer' },
  { role: ROLES.ADMIN, email: 'admin@agrinova.demo', label: 'Admin' },
];

export async function login(email, password) {
  const user = db.users.where((u) => u.email.toLowerCase() === String(email).trim().toLowerCase())[0];
  if (!user || user.password !== password) return { ok: false, error: 'Email or password is incorrect.' };
  if (user.active === false) return { ok: false, error: 'This account is suspended. Contact the AgriNova support team.' };
  sessionStorage.setItem(SESSION_KEY, user.id);
  return { ok: true, user: publicUser(user) };
}

export async function loginAsDemo(role) {
  const account = DEMO_ACCOUNTS.find((a) => a.role === role);
  if (!account) return { ok: false, error: 'Unknown demo role.' };
  return login(account.email, PASSWORD);
}

export async function register(role, data) {
  if (!ALLOWED_SIGNUP.includes(role)) return { ok: false, error: 'That account type cannot be created here.' };
  const email = String(data.email ?? '').trim().toLowerCase();
  if (db.users.where((u) => u.email.toLowerCase() === email).length) {
    return { ok: false, error: 'An account with this email already exists.' };
  }
  const isProvider = role === ROLES.STORAGE || role === ROLES.TRANSPORT;
  const user = db.users.insert({
    role, // role comes from the route, never from the form body
    email,
    password: data.password,
    fullName: data.fullName,
    phone: data.phone ?? '',
    province: data.province ?? '',
    district: data.district ?? '',
    tehsil: data.tehsil ?? '',
    village: data.village ?? '',
    farmSize: data.farmSize ? Number(data.farmSize) : null,
    landUnit: data.landUnit ?? 'acre',
    soilType: data.soilType ?? '',
    irrigation: data.irrigation ?? '',
    experienceYears: data.experienceYears ? Number(data.experienceYears) : null,
    businessName: data.businessName ?? '',
    address: data.address ?? '',
    description: data.description ?? '',
    registrationStatus: isProvider ? 'pending' : 'approved',
    registrationNote: '',
    active: true,
  });
  sessionStorage.setItem(SESSION_KEY, user.id);
  return { ok: true, user: publicUser(user) };
}

export async function getCurrentUser() {
  const id = sessionStorage.getItem(SESSION_KEY);
  if (!id) return null;
  const user = db.users.find(id);
  if (!user || user.active === false) return null;
  return publicUser(user);
}

export const logout = () => sessionStorage.removeItem(SESSION_KEY);

export const getSessionId = () => sessionStorage.getItem(SESSION_KEY);
export { publicUser };
