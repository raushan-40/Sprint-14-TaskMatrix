const stripe = require('stripe');

/**
 * Returns the Stripe secret key from environment variable.
 * Returns null if not configured, allowing graceful startup.
 */
function getStripeSecretKey() {
  const secretKey = process.env.STRIPE_SECRET_KEY;

  if (!secretKey || typeof secretKey !== 'string' || secretKey.trim() === '') {
    return null;
  }

  return secretKey.trim();
}

/**
 * Initializes a reusable Stripe client for the backend.
 *
 * SECURITY: This module safely handles missing Stripe configuration.
 * If STRIPE_SECRET_KEY is not set, it returns null for isConfigured.
 * This allows the backend to start without Stripe configured.
 *
 * The stripe client is created lazily on first access to avoid
 * unnecessary initialization at startup.
 */
let stripeClient = null;
let isConfigured = false;

function initializeStripe() {
  if (stripeClient !== null) {
    return { stripeClient, isConfigured };
  }

  const secretKey = getStripeSecretKey();

  if (!secretKey) {
    isConfigured = false;
    stripeClient = null;
    return { stripeClient: null, isConfigured: false };
  }

  try {
    stripeClient = stripe(secretKey);
    isConfigured = true;
    return { stripeClient, isConfigured };
  } catch (error) {
    console.error('Stripe initialization failed:', error.message);
    isConfigured = false;
    stripeClient = null;
    return { stripeClient: null, isConfigured: false };
  }
}

/**
 * Gets the Stripe client instance.
 * Initializes on first call. Returns null if Stripe is not configured.
 * Use checkIsConfigured() before attempting Stripe operations.
 *
 * @returns {Object|null} The Stripe SDK client or null if not configured
 */
function getStripeClient() {
  if (stripeClient === null) {
    const result = initializeStripe();
    return result.stripeClient;
  }
  return stripeClient;
}

/**
 * Checks if Stripe has been properly configured.
 *
 * @returns {boolean} True if STRIPE_SECRET_KEY is set and valid
 */
function checkIsConfigured() {
  if (stripeClient !== null || isConfigured !== false) {
    return isConfigured;
  }

  const result = initializeStripe();
  return result.isConfigured;
}

/**
 * Gets a clear error message when Stripe is not configured.
 * Useful for returning to clients in checkout endpoints.
 *
 * @returns {string} Error message indicating Stripe needs configuration
 */
function getNotConfiguredError() {
  return 'Stripe is not configured. Set STRIPE_SECRET_KEY environment variable.';
}

module.exports = {
  getStripeClient,
  checkIsConfigured,
  getNotConfiguredError,
  // Expose stripe module for direct imports if needed
  stripe,
};