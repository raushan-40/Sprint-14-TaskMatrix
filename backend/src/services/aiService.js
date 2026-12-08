/**
 * AI Service for Task Sub-step Generation
 *
 * Generates actionable sub-steps for tasks using Google Gemini AI.
 */

const { getGeminiConfig } = require('../config/gemini');
const { aiResponseSchema } = require('../schemas/aiSchema');

// Retry configuration
const MAX_RETRIES = 3;
const RETRY_DELAYS = [2000, 4000, 8000]; // Exponential backoff: 2s, 4s, 8s

/**
 * Sleep for a specified duration with random jitter
 * @param {number} ms - Base delay in milliseconds
 * @returns {Promise<void>}
 */
function sleep(ms) {
  const jitter = Math.random() * 0.5 * ms; // Up to 50% random jitter
  return new Promise(resolve => setTimeout(resolve, ms + jitter));
}

/**
 * Check if an error is a transient provider failure that should be retried
 * @param {Error} error - The error to check
 * @returns {boolean} - True if error is retryable
 */
function isRetryableError(error) {
  if (!error) return false;

  // HTTP 503 UNAVAILABLE - model experiencing high demand
  if (error.message && error.message.includes('503')) {
    return true;
  }

  // Check for status code in various error formats
  if (error.status === 503) return true;
  if (error.statusCode === 503) return true;

  // Google AI SDK specific error formats
  if (error.message && (
    error.message.includes('UNAVAILABLE') ||
    error.message.includes('ResourceExhausted') ||
    error.message.includes('ServiceUnavailable')
  )) {
    return true;
  }

  // Provider timeout
  if (error.name === 'TimeoutError' || error.code === 'ETIMEDOUT') {
    return true;
  }

  return false;
}

/**
 * Check if an error is a permanent failure that should NOT be retried
 * @param {Error} error - The error to check
 * @returns {boolean} - True if error is non-retryable
 */
function isNonRetryableError(error) {
  if (!error) return false;

  // Case-insensitive message matching (Gemini uses e.g. "Invalid API key provided")
  const msg = error.message ? String(error.message).toLowerCase() : '';

  // HTTP 400 Bad Request - invalid model name
  if (msg.includes('400')) {
    return true;
  }
  if (error.status === 400 || error.statusCode === 400) {
    return true;
  }

  // Authentication/credentials errors
  if (
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('permission denied') ||
    msg.includes('invalid api key') ||
    msg.includes('invalid_api_key')
  ) {
    return true;
  }
  if (error.status === 401 || error.status === 403) {
    return true;
  }
  if (error.statusCode === 401 || error.statusCode === 403) {
    return true;
  }

  // User input validation errors (handled at schema level)
  if (error.name === 'ZodError') {
    return true;
  }

  return false;
}

/**
 * Core Gemini API call with retry logic
 * @param {object} models - Gemini models object
 * @param {string} modelName - Model name
 * @param {string} prompt - The prompt to send
 * @returns {Promise<{ success: boolean, data?: Object, message?: string }>}
 */
async function callGeminiWithRetry(models, modelName, prompt) {
  let lastError = null;
  let attempt = 0;

  while (attempt <= MAX_RETRIES) {
    try {
      const result = await models.generateContent({
        model: modelName,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'object',
            properties: {
              substeps: {
                type: 'array',
                minItems: 1,
                maxItems: 10,
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string', minLength: 1, maxLength: 200 },
                    description: { type: 'string', maxLength: 1000 }
                  },
                  required: ['title']
                }
              }
            },
            required: ['substeps']
          },
          maxOutputTokens: 1000,
          temperature: 0.7,
        },
      });

      // Parse the response
      const responseText = result.text;
      const parsed = JSON.parse(responseText);

      // Validate the response using Zod schema
      const validationResult = aiResponseSchema.safeParse(parsed);
      if (!validationResult.success) {
        console.error('AI response validation failed:', validationResult.error);
        return {
          success: false,
          message: 'AI returned an unexpected response format'
        };
      }

      return {
        success: true,
        data: validationResult.data
      };

    } catch (error) {
      lastError = error;

      // Check for permanent errors - do not retry
      if (isNonRetryableError(error)) {
        // Handle JSON parsing errors
        if (error instanceof SyntaxError) {
          console.error('Failed to parse AI JSON response:', error.message);
          return {
            success: false,
            message: 'AI returned an invalid response format'
          };
        }

        // Handle Gemini API errors that are not retryable
        if (error.name === 'SafetyException') {
          console.error('Gemini safety error:', error.message);
          return {
            success: false,
            message: 'AI content blocked by safety filters'
          };
        }

        if (error.name === 'GoogleGenerativeAIError') {
          console.error('Gemini API error:', error.message);
          // Check if it's a retryable 503
          if (isRetryableError(error)) {
            // Will continue to retry below
          } else {
            return {
              success: false,
              message: 'AI service unavailable'
            };
          }
        }

        // Handle other errors
        console.error('AI generation error:', error.message);
        return {
          success: false,
          message: 'Failed to generate sub-steps from AI service'
        };
      }

      // Handle JSON parsing errors separately
      if (error instanceof SyntaxError) {
        console.error('Failed to parse AI JSON response:', error.message);
        return {
          success: false,
          message: 'AI returned an invalid response format'
        };
      }

      // Check if we should retry
      if (isRetryableError(error) && attempt < MAX_RETRIES) {
        const delay = RETRY_DELAYS[Math.min(attempt, RETRY_DELAYS.length - 1)];
        console.log(`Gemini API retryable error on attempt ${attempt + 1}/${MAX_RETRIES + 1}, retrying in ~${delay}ms:`, error.message);
        await sleep(delay);
        attempt++;
        continue;
      }

      // If we exhausted retries or error is not retryable
      if (isRetryableError(error)) {
        console.error(`Gemini API unavailable after ${MAX_RETRIES + 1} attempts:`, error.message);
      } else {
        console.error('AI generation error:', error.message);
      }

      // Return graceful error after retries exhausted
      return {
        success: false,
        message: 'AI service temporarily unavailable. Please try again later.'
      };
    }
  }

  // Should not reach here, but return safe error if it does
  return {
    success: false,
    message: 'AI service temporarily unavailable. Please try again later.'
  };
}

/**
 * Generate task sub-steps using Gemini AI
 *
 * @param {string} title - Task title
 * @param {string} [description] - Optional task description
 * @returns {Promise<{ success: boolean, data?: Object, message?: string }>}
 */
async function generateTaskSubsteps(title, description) {
  const { models, configError, modelName } = getGeminiConfig();

  // Return 503 if Gemini credentials are not configured
  if (!models) {
    return {
      success: false,
      message: configError || 'Gemini AI credentials not configured'
    };
  }

  // Build the prompt according to requirements
  const prompt = `You are a practical task-planning assistant. Generate actionable sub-steps for the following task.

Task Title: ${title}
${description ? `Task Description: ${description}` : ''}

Generate 3-6 concise, actionable sub-steps. Each step should be relevant to the task. Avoid vague or repetitive actions. Do not invent deadlines or factual claims.

Return your response as a valid JSON object matching this exact structure:
{
  "substeps": [
    {
      "title": "Brief actionable title",
      "description": "Short, useful description"
    }
  ]
}

Do not include any text before or after the JSON object.`;

  return callGeminiWithRetry(models, modelName, prompt);
}

module.exports = {
  generateTaskSubsteps,
  isRetryableError,
  isNonRetryableError,
  MAX_RETRIES,
  RETRY_DELAYS
};