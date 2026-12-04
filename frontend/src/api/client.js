import { ApiError, localizeErrorMessage } from './errors.js';

const BASE = import.meta.env.VITE_API_URL || '/api';
const KEY = 'qms_token';
const store = () => (typeof sessionStorage !== 'undefined' ? sessionStorage : null);

let token = store()?.getItem(KEY) || null;
const authListeners = new Set();

export const getToken = () => token;
export function setToken(t) {
  token = t;
  if (t) store()?.setItem(KEY, t); else store()?.removeItem(KEY);
}

export function onAuthEvent(fn) {
  authListeners.add(fn);
  return () => authListeners.delete(fn);
}

function emitAuthEvent(type) {
  for (const fn of authListeners) {
    try { fn(type); } catch { /* ignore listener errors */ }
  }
}

async function request(method, url, body) {
  let res;
  try {
    res = await fetch(BASE + url, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    throw new ApiError(0, localizeErrorMessage(err?.message, 0), err?.message || '');
  }
  const raw = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const rawMsg = raw?.error || raw?.message || '';
    const msg = localizeErrorMessage(rawMsg, res.status);
    if (url !== '/auth/login') {
      if (res.status === 401) {
        emitAuthEvent('unauthorized');
      } else if (res.status === 403) {
        const lower = rawMsg.toLowerCase();
        if (lower.includes('change') && lower.includes('password')) {
          emitAuthEvent('must_change_password');
        } else if (lower.includes('deactivated')) {
          emitAuthEvent('deactivated');
        }
      }
    }
    throw new ApiError(res.status, msg, rawMsg);
  }
  return raw?.data !== undefined ? raw.data : raw;
}

export const api = {
  get: (u) => request('GET', u),
  post: (u, b) => request('POST', u, b ?? {}),
  put: (u, b) => request('PUT', u, b ?? {}),
  patch: (u, b) => request('PATCH', u, b ?? {}),
  delete: (u) => request('DELETE', u),
};
export { ApiError };
