// Every server route the app uses (same routes as the web client's api.js). The session is the server's httpOnly cookie,
// kept by the native cookie jar, so every call goes out with credentials. A hung request counts as a network failure.
import { MESSAGES, TIMING } from './config.js';

export const API_BASE = process.env.EXPO_PUBLIC_API_BASE || 'https://track-elweek.vercel.app';

let networkListener = () => {};
export const onNetworkResult = fn => { networkListener = fn; };
let authNotice = '';
export function takeAuthNotice() { const n = authNotice; authNotice = ''; return n; }

async function request(path, { method = 'GET', body, timeoutMs = TIMING.REQUEST_TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response, data = null;
  try {
    response = await fetch(API_BASE + '/api' + path, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    networkListener(true);
    try { data = await response.json(); } catch (e) { if (response.ok) throw e; }
  } catch (_) {
    if (!response) networkListener(false);
    throw new Error(MESSAGES.OFFLINE);
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    const e = new Error((data && data.error) || MESSAGES.GENERIC_ERROR);
    e.status = response.status;
    e.code = data && data.code;
    if (e.code === 'disabled') authNotice = e.message;
    throw e;
  }
  return data;
}

export const isPermanent = e => !!e.status && e.status < 500 && e.status !== 408 && e.status !== 429;
export const login = (email, password) => request('/auth/login', { method: 'POST', body: { email, password } });
export const register = (name, email, password) => request('/auth/register', { method: 'POST', body: { name, email, password } });
export const logout = () => request('/auth/logout', { method: 'POST' });
export const fetchSession = weekKeys => request(`/session?weeks=${weekKeys.join(',')}`);
export const fetchWeeks = weekKeys => request(`/data/weeks?keys=${weekKeys.join(',')}`);
export const saveData = body => request('/data', { method: 'PUT', body });
export const applyRowsForward = (week, items) => request('/data/apply-forward', { method: 'POST', body: { week, items } });
export const exportNotebook = () => request('/data/export', { timeoutMs: TIMING.BACKUP_TIMEOUT_MS });
export const importNotebook = state => request('/data/import', { method: 'PUT', body: { state }, timeoutMs: TIMING.BACKUP_TIMEOUT_MS });
export const deleteNotebook = () => request('/data', { method: 'DELETE' });
