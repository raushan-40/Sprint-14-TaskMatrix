/**
 * AI Routes
 *
 * Routes for AI-powered task sub-step generation.
 */

const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const { aiSuggestSchema } = require('../schemas/aiSchema');
const { suggestSubsteps } = require('../controllers/aiController');

const router = express.Router();

/**
 * POST /api/ai/suggest
 * Generate task sub-steps using Gemini AI
 *
 * Authentication: Required (JWT Bearer token)
 * Validation: AI input schema validates title and description
 */
router.post('/suggest', authMiddleware, validate(aiSuggestSchema), suggestSubsteps);

module.exports = router;