// The "backend for now": one object in localStorage with a small collection API.
// Pages never touch localStorage directly - they call the services in this folder,
// so switching to a real REST API later only means changing this layer.
import { buildSeed } from '../data/seed.js';

const KEY = 'agrinova.v2.data';
const listeners = new Set();

let state = null;
let lastSaved = null;

const read = () => {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export function save() {
  try {
    const raw = JSON.stringify(state);
    localStorage.setItem(KEY, raw);
    lastSaved = raw;
  } catch (error) {
    // Photos are stored as data URLs, so a very full browser profile can hit the
    // local-storage quota. Roll back to the last good copy and tell the user.
    if (lastSaved) { try { state = JSON.parse(lastSaved); } catch { /* keep memory state */ } }
    console.error('Could not save AgriNova data', error);
    const quota = error?.name === 'QuotaExceededError' || error?.code === 22 || error?.code === 1014;
    throw new Error(quota
      ? 'This browser is out of storage space. Remove a photo or two and try again.'
      : 'Could not save your changes in this browser. Please try again.');
  }
  listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
  window.dispatchEvent(new Event('agrinova:change'));
}

export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export const newId = (prefix) => `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;

const collection = (name, prefix) => ({
  all: () => [...(state[name] ?? [])],
  find: (id) => (state[name] ?? []).find((row) => row.id === id) ?? null,
  where: (predicate) => (state[name] ?? []).filter(predicate),
  insert: (row) => {
    const item = { id: row.id ?? newId(prefix), createdAt: new Date().toISOString(), ...row };
    state[name] = [item, ...(state[name] ?? [])];
    save();
    return item;
  },
  update: (id, patch) => {
    const index = (state[name] ?? []).findIndex((row) => row.id === id);
    if (index < 0) return null;
    state[name][index] = { ...state[name][index], ...patch };
    save();
    return state[name][index];
  },
  remove: (id) => {
    const before = state[name]?.length ?? 0;
    state[name] = (state[name] ?? []).filter((row) => row.id !== id);
    save();
    return before !== state[name].length;
  },
});

export const db = {
  get users() { return collection('users', 'usr'); },
  get harvests() { return collection('harvests', 'hv'); },
  get services() { return collection('services', 'sv'); },
  get bookings() { return collection('bookings', 'bk'); },
  get inquiries() { return collection('inquiries', 'inq'); },
  get notifications() { return collection('notifications', 'nt'); },
  get activities() { return collection('activities', 'ac'); },
  get reports() { return collection('reports', 'rp'); },
  get recommendations() { return collection('recommendations', 'rc'); },
  ready: () => state !== null,
};

export function initDatabase() {
  const stored = read();
  if (stored && stored.users?.length) {
    state = stored;
    lastSaved = JSON.stringify(stored);
  } else {
    state = buildSeed();
    save();
  }
  return state;
}

export function resetDemoData() {
  state = buildSeed();
  lastSaved = null;
  save();
  return state;
}

// Handy for debugging in the browser console.
window.agrinovaDb = db;
