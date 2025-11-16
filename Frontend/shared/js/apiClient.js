const DEFAULT_BASE_URL = 'http://localhost:3000';
const STORAGE_KEYS = {
  token: 'lib.auth.token',
  role: 'lib.auth.role',
  apiBase: 'lib.api.base'
};

function resolveBaseUrl() {
  const attrBase = document?.body?.dataset?.apiBase;
  const globalBase = window.__LIB_API_BASE__;
  const storedBase = localStorage.getItem(STORAGE_KEYS.apiBase);
  return attrBase || globalBase || storedBase || DEFAULT_BASE_URL;
}

export function setApiBase(url) {
  if (url) {
    localStorage.setItem(STORAGE_KEYS.apiBase, url);
  }
}

export function getToken() {
  return localStorage.getItem(STORAGE_KEYS.token) || '';
}

export function getRole() {
  return localStorage.getItem(STORAGE_KEYS.role) || '';
}

export function setAuthSession({ token, role }) {
  if (token) {
    localStorage.setItem(STORAGE_KEYS.token, token);
  }
  if (role) {
    localStorage.setItem(STORAGE_KEYS.role, role);
  }
}

export function clearAuthSession() {
  localStorage.removeItem(STORAGE_KEYS.token);
  localStorage.removeItem(STORAGE_KEYS.role);
}

export function isAdmin() {
  return getRole() === 'admin';
}

export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers = {},
    auth = true,
    raw = false
  } = options;

  const finalHeaders = { ...headers };
  const hasJsonBody = body && !(body instanceof FormData);

  if (hasJsonBody) {
    finalHeaders['Content-Type'] = finalHeaders['Content-Type'] || 'application/json';
  }
  finalHeaders['Accept'] = finalHeaders['Accept'] || 'application/json';

  const token = getToken();
  if (auth && token) {
    finalHeaders['Authorization'] = `Bearer ${token}`;
  }

  const fetchOptions = { method, headers: finalHeaders };
  if (body !== undefined) {
    fetchOptions.body = hasJsonBody ? JSON.stringify(body) : body;
  }

  const response = await fetch(`${resolveBaseUrl()}${path}`, fetchOptions);
  if (raw) {
    return response;
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch (err) {
      payload = null;
    }
  } else {
    payload = await response.text();
  }

  if (!response.ok) {
    const error = new Error(payload?.message || 'Yêu cầu thất bại');
    error.status = response.status;
    error.data = payload;
    throw error;
  }

  return payload;
}

export function getErrorMessage(err, fallback = 'Đã xảy ra lỗi') {
  if (!err) return fallback;
  if (typeof err === 'string') return err;
  if (err?.data?.message) return err.data.message;
  if (err?.message) return err.message;
  return fallback;
}
