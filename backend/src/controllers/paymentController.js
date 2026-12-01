const { getStripeClient, checkIsConfigured, getNotConfiguredError } = require('../config/stripe');

/**
 * Creates a Stripe Checkout Session for the authenticated user.
 * Uses server-controlled price ID from environment variables.
 */
async function createCheckoutSession(req, res) {
  try {
    // Verify Stripe is configured
    if (!checkIsConfigured()) {
      return res.status(503).json({
        message: getNotConfiguredError(),
      });
    }

    // Get Stripe client
    const stripe = getStripeClient();
    if (!stripe) {
      return res.status(503).json({
        message: 'Stripe client not available',
      });
    }

    // Get the server-configured Price ID
    const priceId = process.env.STRIPE_PRICE_ID;
    if (!priceId || typeof priceId !== 'string' || priceId.trim() === '') {
      return res.status(503).json({
        message: 'STRIPE_PRICE_ID is not configured',
      });
    }

    // Get the authenticated user's ID from the verified JWT
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({
        message: 'User not authenticated',
      });
    }

    // Get CLIENT_URL for success/cancel URLs
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

    // Create Stripe Checkout Session with server-controlled configuration
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [
        {
          price: priceId.trim(),
          quantity: 1,
        },
      ],
      success_url: `${clientUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientUrl}/checkout/cancel`,
      client_reference_id: userId,
      metadata: {
        userId: userId,
      },
    });

    // Return only safe response data to the client
    return res.status(200).json({
      url: session.url,
      sessionId: session.id,
    });
  } catch (error) {
    // Handle Stripe API errors safely without exposing stack traces
    console.error('Stripe Checkout Session creation error:', error.message);
    return res.status(500).json({
      message: 'Failed to create checkout session',
    });
  }
}

module.exports = {
  createCheckoutSession,
};