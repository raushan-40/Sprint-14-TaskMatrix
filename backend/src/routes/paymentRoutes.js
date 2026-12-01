const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { createCheckoutSession } = require('../controllers/paymentController');

const router = express.Router();

/**
 * Payment Checkout endpoints
 * All routes are protected by JWT authentication middleware
 */
router.post('/create-checkout-session', authMiddleware, createCheckoutSession);

module.exports = router;