// ML crop service se baat karne ka ek hi darwaza.
//
// Sirf yeh file `ML_SERVICE_URL` ko janti hai. Baqi backend kabhi seedha ML se
// baat nahi karta, taake service badalne par sirf yahan tabdeeli ho.
//
// Design:
// - Har call ka apna timeout (`ML_TIMEOUT_MS`) hai, AbortController se.
// - Network error, timeout, 5xx ya toota JSON = "unavailable" -> caller fallback
//   chala sakta hai.
// - 4xx = "invalid" -> user ki ghalat value; caller 400 bana kar saaf paigham deta hai.

import { env } from '../config/env.js';

export class MlError extends Error {
  constructor(message, { code, status, detail } = {}) {
    super(message);
    this.name = 'MlError';
    this.code = code; // ML_UNAVAILABLE | ML_INVALID
    this.status = status;
    this.detail = detail;
  }
}

// Health endpoint ko har request par nahi poochna: 30 second ka cache.
const HEALTH_CACHE_MS = 30_000;
let healthCache = { checkedAt: 0, value: 'down' };

export function resetHealthCache() {
  healthCache = { checkedAt: 0, value: 'down' };
}

const baseUrl = () => env.ML_SERVICE_URL.replace(/\/+$/, '');

const detailMessage = (data, fallback) => {
  if (typeof data?.detail === 'string') return data.detail;
  if (Array.isArray(data?.detail)) {
    const parts = data.detail
      .map((item) => item?.msg ?? item?.message ?? '')
      .filter(Boolean);
    if (parts.length) return parts.join('; ');
  }
  return fallback;
};

async function call(path, { method = 'GET', body, timeoutMs } = {}) {
  const waitMs = timeoutMs ?? env.ML_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), waitMs);

  let response;
  try {
    response = await fetch(`${baseUrl()}${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    const timedOut = controller.signal.aborted;
    throw new MlError(
      timedOut
        ? `The advisor service did not answer within ${waitMs} ms.`
        : 'The advisor service is not reachable.',
      { code: 'ML_UNAVAILABLE', detail: error?.cause?.code ?? error?.message },
    );
  } finally {
    clearTimeout(timer);
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new MlError('The advisor service sent an answer that could not be read.', {
        code: 'ML_UNAVAILABLE',
        status: response.status,
      });
    }
  }

  if (!response.ok) {
    const detail = detailMessage(data, `The advisor service answered ${response.status}.`);
    const unavailable = response.status >= 500;
    throw new MlError(detail, {
      code: unavailable ? 'ML_UNAVAILABLE' : 'ML_INVALID',
      status: response.status,
      detail,
    });
  }

  return data;
}

// Fallback ka faisla: sirf in errors par rules engine chalega.
export const isUnavailable = (error) => error?.code === 'ML_UNAVAILABLE';

export function predict(input) {
  return call('/predict', { method: 'POST', body: input });
}

export function modelInfo() {
  return call('/model-info');
}

// GET /health ke liye. Kabhi throw nahi karta: 'up' ya 'down'.
export async function health() {
  if (Date.now() - healthCache.checkedAt < HEALTH_CACHE_MS) return healthCache.value;

  let value = 'down';
  try {
    const data = await call('/health', { timeoutMs: Math.min(1500, env.ML_TIMEOUT_MS) });
    if (data?.status === 'ok') value = 'up';
  } catch {
    value = 'down';
  }

  healthCache = { checkedAt: Date.now(), value };
  return value;
}
