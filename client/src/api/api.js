const TOKEN_KEY = 'campusflow_token';
const USER_KEY = 'campusflow_user';

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setStoredSession(token, user) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
  if (user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(USER_KEY);
  }
}

export function clearStoredSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function friendlyStatusFallback(status) {
  switch (status) {
    case 400:
      return 'Please check your input and try again.';
    case 401:
      return 'Your session has expired or credentials are invalid. Please sign in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested resource could not be found.';
    case 409:
      return 'This action conflicts with existing data.';
    case 429:
      return 'Too many requests. Please wait a moment and try again.';
    case 500:
      return 'Something went wrong on the server. Please try again shortly.';
    default:
      return `Request failed (${status}). Please try again.`;
  }
}

let onUnauthorizedHandler = null;
export function registerUnauthorizedHandler(fn) {
  onUnauthorizedHandler = fn;
}

export async function apiRequest(endpoint, options = {}) {
  const { method = 'GET', body, headers = {}, skipAuth = false } = options;
  const token = skipAuth ? '' : getStoredToken();

  const finalHeaders = { ...headers };
  if (token && !finalHeaders.Authorization) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined && !(body instanceof FormData) && !finalHeaders['Content-Type']) {
    finalHeaders['Content-Type'] = 'application/json';
  }

  let response;
  try {
    response = await fetch(endpoint, {
      method,
      headers: finalHeaders,
      body:
        body === undefined
          ? undefined
          : body instanceof FormData || typeof body === 'string'
            ? body
            : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      'Unable to reach the CampusFlow server. Please verify the backend is running.',
      0
    );
  }

  const contentType = response.headers.get('content-type') || '';
  let data = null;

  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } else {
    const text = await response.text().catch(() => '');
    data = text;
  }

  if (!response.ok) {
    if (response.status === 401 && !skipAuth && endpoint !== '/api/auth/login') {
      clearStoredSession();
      onUnauthorizedHandler?.();
    }
    const friendly =
      (data && typeof data === 'object' && (data.error || data.message)) ||
      friendlyStatusFallback(response.status);
    throw new ApiError(friendly, response.status, data);
  }

  return data;
}

export const api = {
  get: (url, opts) => apiRequest(url, { ...opts, method: 'GET' }),
  post: (url, body, opts) => apiRequest(url, { ...opts, method: 'POST', body }),
  patch: (url, body, opts) => apiRequest(url, { ...opts, method: 'PATCH', body }),
  delete: (url, opts) => apiRequest(url, { ...opts, method: 'DELETE' }),
};
