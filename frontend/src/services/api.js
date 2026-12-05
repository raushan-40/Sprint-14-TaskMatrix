const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

const TOKEN_STORAGE_KEY = 'token';

/**
 * Get stored JWT token from localStorage
 */
function getStoredToken() {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    return typeof token === 'string' && token.trim().length > 0 ? token.trim() : null;
  } catch {
    return null;
  }
}

/**
 * Build headers with optional Bearer token authorization
 */
function buildHeaders(includeAuth = false) {
  const headers = {
    'Content-Type': 'application/json',
  };

  if (includeAuth) {
    const token = getStoredToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  return headers;
}

/**
 * Generic POST request with optional auth
 */
async function postJson(endpoint, payload, includeAuth = false) {
  let response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: buildHeaders(includeAuth),
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error('Unable to reach the server. Please check your connection and try again.');
  }

  return handleResponse(response);
}

/**
 * Generic GET request with optional auth
 */
async function getJson(endpoint, includeAuth = false) {
  let response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'GET',
      headers: buildHeaders(includeAuth),
    });
  } catch {
    throw new Error('Unable to reach the server. Please check your connection and try again.');
  }

  return handleResponse(response);
}

/**
 * Generic PUT request with optional auth
 */
async function putJson(endpoint, payload, includeAuth = false) {
  let response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'PUT',
      headers: buildHeaders(includeAuth),
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error('Unable to reach the server. Please check your connection and try again.');
  }

  return handleResponse(response);
}

/**
 * Generic DELETE request with optional auth
 */
async function deleteJson(endpoint, includeAuth = false) {
  let response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'DELETE',
      headers: buildHeaders(includeAuth),
    });
  } catch {
    throw new Error('Unable to reach the server. Please check your connection and try again.');
  }

  return handleResponse(response);
}

/**
 * Handle HTTP response and parse JSON
 */
async function handleResponse(response) {
  let data = null;
  const contentType = response.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const message =
      data && typeof data.message === 'string' && data.message.trim()
        ? data.message
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data || {};
}

// Authentication endpoints (no auth required)
export function registerUser({ name, email, password }) {
  return postJson('/api/auth/register', { name, email, password });
}

export function loginUser({ email, password }) {
  return postJson('/api/auth/login', { email, password });
}

// Task API endpoints (auth required)
export function createTask(taskData) {
  return postJson('/api/tasks', taskData, true);
}

export function getAuthenticatedTasks() {
  return getJson('/api/tasks', true);
}

export function getTaskById(taskId) {
  return getJson(`/api/tasks/${taskId}`, true);
}

export function updateTask(taskId, taskData) {
  return putJson(`/api/tasks/${taskId}`, taskData, true);
}

export function deleteTask(taskId) {
  return deleteJson(`/api/tasks/${taskId}`, true);
}

// Payment Checkout endpoints (auth required)
export function createCheckoutSession() {
  return postJson('/api/payments/create-checkout-session', {}, true);
}

// AI endpoints (auth required)
export function suggestTaskSubsteps(payload) {
  return postJson('/api/ai/suggest', payload, true);
}