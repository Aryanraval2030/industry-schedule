import { API_BASE_URL, TOKEN_STORAGE_KEY } from '../utils/constants.js';

export const getStoredToken = () => {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
};

export const setStoredToken = (token) => {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
};

export const clearStoredToken = () => {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
};

const buildRequestInit = (options = {}) => {
  const isFormData = options.body instanceof FormData;
  const token = getStoredToken();

  const headers = {
    ...(options.headers || {})
  };

  if (!isFormData && options.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const body =
    !isFormData && options.body !== undefined && typeof options.body !== 'string'
      ? JSON.stringify(options.body)
      : options.body;

  return {
    ...options,
    credentials: 'include',
    headers,
    body
  };
};

export const apiRequest = async (endpoint, options = {}) => {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, buildRequestInit(options));

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    if (response.status === 401 && !options.skipAuthClear) {
      clearStoredToken();
    }
    throw new Error(data?.message || `API request failed (${response.status})`);
  }

  return data;
};

export const apiDownload = async (endpoint, filename = 'download') => {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, buildRequestInit({ method: 'GET' }));

  if (!response.ok) {
    let message = `Download failed (${response.status})`;
    try {
      const errData = await response.json();
      if (errData?.message) message = errData.message;
    } catch {
      // Non-JSON error response
    }
    throw new Error(message);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
};
