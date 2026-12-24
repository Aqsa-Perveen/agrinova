// One place that talks to the AgriNova backend.
//
// Pages never call fetch directly. They call the services in this folder, and
// every service uses these helpers. That keeps three promises in one spot:
// - the access token lives in memory only (the refresh token is an httpOnly cookie),
// - a 401 is retried once after refreshing the session,
// - a server error becomes `new Error(message)`, so pages keep their existing
//   `catch (error) { toastError(error) }` code.
//
// Server messages are English. `errorFrom` passes them through t(), so a
// translated message shows in Urdu and unknown strings stay as they came.
import { t } from './language.js';

const envBase = () => {
  // Tests and non-browser hosts can point at a real server.
  if (typeof globalThis !== 'undefined' && globalThis.AGRINOVA_API_BASE) {
    return String(globalThis.AGRINOVA_API_BASE);
  }
  try {
    const fromVite = import.meta.env?.VITE_API_BASE;
    if (fromVite) return String(fromVite);
  } catch {
    // import.meta.env does not exist outside Vite.
  }
  // Development goes through the Vite proxy, so same-origin works.
  return '/api/v1';
};

export const API_BASE = envBase();

let accessToken = null;
let refreshInFlight = null;

export const setToken = (token) => { accessToken = token ?? null; };
export const getToken = () => accessToken;

const queryString = (query = {}) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, value);
  }
  const text = params.toString();
  return text ? `?${text}` : '';
};

const errorFrom = (status, body) => {
  const raw = body?.error?.message || body?.message || `Request failed (${status}).`;
  const message = t(raw);
  const error = new Error(message);
  error.status = status;
  error.code = body?.error?.code ?? null;
  error.fields = body?.error?.fields ?? null;
  return error;
};

async function rawFetch(path, { method = 'GET', body, query, auth = true, formData, retry = true } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const response = await fetch(`${API_BASE}${path}${queryString(query)}`, {
    method,
    headers,
    credentials: 'include',
    body: formData ?? (body === undefined ? undefined : JSON.stringify(body)),
  });

  // A dead access token gets one silent refresh, then the same request again.
  if (response.status === 401 && auth && retry) {
    const refreshed = await refreshSession();
    if (refreshed) return rawFetch(path, { method, body, query, auth, formData, retry: false });
  }

  let payload = null;
  if (response.status !== 204) {
    const text = await response.text();
    try { payload = text ? JSON.parse(text) : null; } catch { payload = null; }
  }

  if (!response.ok) throw errorFrom(response.status, payload);
  return payload;
}

// Only one refresh runs at a time; every other 401 waits for its result.
export function refreshSession() {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const response = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          headers: {
  'X-Requested-With': 'agrinova',
},
          credentials: 'include',
        });
        if (!response.ok) return false;
        const data = await response.json();
        setToken(data.accessToken);
        return true;
      } catch {
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

export const request = (path, options) => rawFetch(path, options);

// Lists are paginated on the server (pageSize max 50). This walks every page so
// pages keep receiving one plain array.
export async function getAll(path, query = {}, pageSize = 50) {
  const items = [];
  let page = 1;
  for (;;) {
    const data = await request(path, { query: { ...query, page, pageSize } });
    const rows = data?.items ?? [];
    items.push(...rows);
    const total = Number(data?.total ?? items.length);
    if (!rows.length || items.length >= total) break;
    page += 1;
  }
  return items;
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
