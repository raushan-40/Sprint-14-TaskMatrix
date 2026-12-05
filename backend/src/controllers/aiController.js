/**
 * AI Controller
 *
 * Handles AI-powered task sub-step generation endpoint.
 */

const { generateTaskSubsteps } = require('../services/aiService');

/**
 * Handle POST /api/ai/suggest
 * Generate task sub-steps using Gemini AI
 */
async function suggestSubsteps(req, res) {
  try {
    const { title, description } = req.body;

    const result = await generateTaskSubsteps(title, description);

    if (!result.success) {
      // Check if credentials are missing
      if (result.message && result.message.includes('not configured')) {
        return res.status(503).json({
          success: false,
          message: 'AI service unavailable - configuration required',
          errors: [{ field: 'server', message: 'GEMINI_API_KEY is not configured' }]
        });
      }

      // Handle other AI service errors
      return res.status(502).json({
        success: false,
        message: result.message || 'AI service error',
        errors: []
      });
    }

    return res.status(200).json({
      success: true,
      data: result.data
    });

  } catch (error) {
    console.error('AI controller error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
      errors: []
    });
  }
}

module.exports = {
  suggestSubsteps
};