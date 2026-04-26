const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function apiRequest(method: string, endpoint: string, body?: unknown) {
  const url = `${API_BASE}${endpoint}`;
  const options: RequestInit = {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
  };
  if (body && method !== 'GET') {
    options.body = JSON.stringify(body);
  }
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  get: (endpoint: string) => apiRequest('GET', endpoint),
  post: (endpoint: string, body?: unknown) => apiRequest('POST', endpoint, body),
  put: (endpoint: string, body?: unknown) => apiRequest('PUT', endpoint, body),
  delete: (endpoint: string) => apiRequest('DELETE', endpoint),
};

export function uploadFile(endpoint: string, file: File) {
  const url = `${API_BASE}${endpoint}`;
  const formData = new FormData();
  formData.append('file', file);
  return fetch(url, {
    method: 'POST',
    credentials: 'include',
    body: formData,
  }).then(async (res) => {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  });
}
