/**
 * AI Service for Task Sub-step Generation
 *
 * Generates actionable sub-steps for tasks using Google Gemini AI.
 */

const { getGeminiConfig } = require('../config/gemini');
const { aiResponseSchema } = require('../schemas/aiSchema');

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

  try {
    // Use generateContent with responseSchema for structured output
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
    // Handle JSON parsing errors
    if (error instanceof SyntaxError) {
      console.error('Failed to parse AI JSON response:', error.message);
      return {
        success: false,
        message: 'AI returned an invalid response format'
      };
    }

    // Handle Gemini API errors
    if (error.name === 'SafetyException' || error.name === 'GoogleGenerativeAIError') {
      console.error('Gemini API error:', error.message);
      return {
        success: false,
        message: 'AI service unavailable'
      };
    }

    // Handle timeout/error
    console.error('AI generation error:', error.message);
    return {
      success: false,
      message: 'Failed to generate sub-steps from AI service'
    };
  }
}

module.exports = {
  generateTaskSubsteps
};