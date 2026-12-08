/**
 * CORS Configuration - Production Hardened
 *
 * Security-hardened CORS configuration for cloud deployment.
 *
 * Key security principles:
 * - NO wildcard origins ('*') - only explicit allowlist
 * - Production mode: REJECTS localhost and any unspecified origins
 * - Client origins must be explicitly configured via CLIENT_ORIGINS env var
 * - No fallback to hardcoded baseline origins in production
 * - Trailing slashes stripped during comparison
 * - credentials: true required for auth headers/cookies
 */

/**
 * Normalize an origin string: trim whitespace, strip trailing slashes.
 * Returns null for empty/non-string input. Rejects "null" literal origin.
 * @param {string} raw - The raw origin header value
 * @returns {string|null} Normalized origin or null if invalid
 */
function normalizeOrigin(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.toLowerCase() === 'null') return null; // never allow null origin
  // Strip ALL trailing slashes (handles http://origin// and similar)
  const normalized = trimmed.replace(/\/+$/, '');
  return normalized.length > 0 ? normalized : null;
}

/**
 * Check if an origin is a localhost development origin.
 * @param {string} origin - The origin to check
 * @returns {boolean} True if localhost/127.0.0.1
 */
function isLocalhostOrigin(origin) {
  if (!origin) return false;
  const lower = origin.toLowerCase();
  return (
    lower.startsWith('http://localhost:') ||
    lower.startsWith('http://127.0.0.1:') ||
    lower.startsWith('https://localhost:') ||
    lower.startsWith('https://127.0.0.1:')
  );
}

/**
 * Get allowed origins based on environment and CLIENT_ORIGINS config.
 *
 * PRODUCTION MODE (NODE_ENV=production):
 * - ONLY allows origins from CLIENT_ORIGINS env var
 * - REJECTS localhost and any baseline origins
 * - Fails safely if CLIENT_ORIGINS is not set
 *
 * DEVELOPMENT MODE:
 * - Allows origins from CLIENT_ORIGINS (if set)
 * - Plus optional additional origins via DEV_ALLOWED_ORIGINS
 */
function getAllowedOrigins() {
  const isProduction = process.env.NODE_ENV === 'production';
  const configured = [];

  // First, parse CLIENT_ORIGINS (comma-separated)
  const rawList = process.env.CLIENT_ORIGINS;
  if (typeof rawList === 'string' && rawList.trim() !== '') {
    for (const entry of rawList.split(',')) {
      const normalized = normalizeOrigin(entry);
      if (normalized && !configured.includes(normalized)) {
        configured.push(normalized);
      }
    }
  }

  // Production mode: NO baseline fallbacks, NO localhost
  if (isProduction) {
    if (configured.length === 0) {
      console.error('SECURITY ERROR: NODE_ENV=production but CLIENT_ORIGINS is not configured');
    }
    return configured; // Only what's in CLIENT_ORIGINS
  }

  // Development mode: allow localhost origins
  const devOrigins = [
    'http://localhost:5173',    // Vite dev server
    'http://localhost:3000',      // Create React App
    'http://127.0.0.1:5173',     // Alternative localhost
  ];

  for (const dev of devOrigins) {
    if (!configured.includes(dev)) {
      configured.push(dev);
    }
  }

  // Optional: additional dev origins via DEV_ALLOWED_ORIGINS
  const devExtra = process.env.DEV_ALLOWED_ORIGINS;
  if (typeof devExtra === 'string' && devExtra.trim() !== '') {
    for (const entry of devExtra.split(',')) {
      const normalized = normalizeOrigin(entry);
      if (normalized && !configured.includes(normalized)) {
        configured.push(normalized);
      }
    }
  }

  return configured;
}

/**
 * Determine whether an incoming Origin header value is allowed.
 * Implements production security: rejects localhost in production mode.
 *
 * @param {string} origin - The Origin header from the request
 * @returns {boolean} True if origin is allowed
 */
function isOriginAllowed(origin) {
  // No Origin header: non-browser clients (curl, mobile apps, same-origin requests)
  // These are NOT cross-origin requests and are always allowed
  if (!origin || typeof origin !== 'string') {
    return true;
  }

  const normalized = normalizeOrigin(origin);
  if (!normalized) {
    return false;
  }

  // Reject explicit "null" origin
  if (normalized.toLowerCase() === 'null') {
    return false;
  }

  // In production: REJECT localhost origins explicitly
  const isProduction = process.env.NODE_ENV === 'production';
  if (isProduction && isLocalhostOrigin(normalized)) {
    console.warn(`CORS BLOCKED: localhost origin rejected in production: ${origin}`);
    return false;
  }

  // Check against allowed origins
  const allowed = getAllowedOrigins();
  return allowed.includes(normalized);
}

/**
 * Build Express cors() options object.
 * Includes credentials for auth headers and comprehensive method/header support.
 *
 * @returns {Object} Express cors options
 */
function buildCorsOptions() {
  return {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) {
        callback(null, true);
      } else {
        console.warn(`CORS DENIED: ${origin}`);
        callback(new Error('Not allowed by CORS policy'));
      }
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true, // Required for auth cookies and Authorization headers
    preflightContinue: false, // Handle OPTIONS automatically
    optionsSuccessStatus: 204, // Standard preflight response
  };
}

module.exports = {
  normalizeOrigin,
  isLocalhostOrigin,
  getAllowedOrigins,
  isOriginAllowed,
  buildCorsOptions,
};