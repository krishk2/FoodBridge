export const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export const apiUrl = (path) => `${API_BASE}/api${path}`;

export const resolveMediaUrl = (url) => {
  if (!url) return '/images/hero-mess.jpg';
  if (url.startsWith('/uploads/') && API_BASE) return `${API_BASE}${url}`;
  return url;
};

let refreshPromise = null;

async function tryRefreshSession() {
  if (!refreshPromise) {
    refreshPromise = fetch(apiUrl('/auth/refresh'), {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

const SKIP_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/google', '/auth/logout'];

export async function api(path, options = {}, allowRetry = true) {
  const isFormData = options.body instanceof FormData;
  const response = await fetch(apiUrl(path), {
    ...options,
    credentials: 'include',
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...options.headers,
    },
  });

  if (
    response.status === 401 &&
    allowRetry &&
    !SKIP_REFRESH_PATHS.some((prefix) => path.startsWith(prefix))
  ) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return api(path, options, false);
    }
  }

  const data = await response.json().catch(() => ({
    message:
      response.status >= 500
        ? 'API server is starting up or unreachable — wait a moment and try again.'
        : 'Unexpected server response',
  }));
  if (!response.ok) throw new Error(data.message || 'Request failed');
  return data;
}

export const get = (p) => api(p);
export const post = (p, body) => api(p, { method: 'POST', body: JSON.stringify(body) });
export const patch = (p, body) => api(p, { method: 'PATCH', body: JSON.stringify(body) });
export const del = (p, body) =>
  api(p, {
    method: 'DELETE',
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

export async function uploadImage(file) {
  const form = new FormData();
  form.append('image', file);
  return api('/uploads', { method: 'POST', body: form });
}
