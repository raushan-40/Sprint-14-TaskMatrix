const jwt = require('jsonwebtoken');

/**
 * Returns the JWT secret from environment variable.
 * Throws if missing or placeholder in production.
 */
function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  const isInvalidOrPlaceholder =
    !secret ||
    typeof secret !== 'string' ||
    secret.trim() === '' ||
    secret.trim() === 'replace_with_a_long_random_secret';

  if (isInvalidOrPlaceholder) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Missing or placeholder JWT_SECRET in production configuration');
    }
    throw new Error('JWT_SECRET environment variable must be configured before signing tokens');
  }

  return secret.trim();
}

/**
 * JWT authentication middleware.
 * Extracts and verifies Bearer token from Authorization header.
 * Sets req.user with authenticated user identity.
 * Returns 401 for missing, malformed, invalid, or expired tokens.
 */
function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    // Check for Authorization header presence
    if (!authHeader || typeof authHeader !== 'string') {
      return res.status(401).json({ message: 'Authorization header is required' });
    }

    // Check Bearer token format
    const trimmedHeader = authHeader.trim();
    if (!trimmedHeader.startsWith('Bearer ') || trimmedHeader.length <= 7) {
      return res.status(401).json({ message: 'Authorization header must be in Bearer token format' });
    }

    // Extract token
    const token = trimmedHeader.slice(7).trim();

    if (!token || token.length === 0) {
      return res.status(401).json({ message: 'Token is required' });
    }

    const secret = getJwtSecret();

    // Verify token
    let payload;
    try {
      payload = jwt.verify(token, secret);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({ message: 'Token has expired' });
      }
      if (err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') {
        return res.status(401).json({ message: 'Invalid token' });
      }
      return res.status(401).json({ message: 'Token verification failed' });
    }

    // Extract user ID from token payload
    // JWT tokens use 'sub' (subject) claim for user ID
    const userId = payload.sub || payload.id || payload.userId;

    if (!userId) {
      return res.status(401).json({ message: 'Token does not contain valid user identity' });
    }

    // Normalize the authenticated user identity
    req.user = {
      userId: String(userId),
    };

    next();
  } catch (err) {
    // If JWT_SECRET is missing/unconfigured
    if (err.message && err.message.includes('JWT_SECRET')) {
      console.error('JWT configuration error:', err.message);
      return res.status(500).json({ message: 'Server configuration error' });
    }

    // Unexpected server error
    console.error('Authentication middleware error:', err.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = authMiddleware;