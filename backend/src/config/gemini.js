/**
 * Gemini AI Configuration
 *
 * This module initializes the Google Gemini AI client lazily to allow
 * the server to start even if the API key is not provided yet.
 */

const { GoogleGenAI } = require('@google/genai');

/**
 * Get the Gemini AI configuration.
 * Returns the client and model instance if credentials are valid.
 *
 * @returns {Object} { genAI, models, modelName, configError }
 */
function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY;
  // Use gemini-3.8-flash as the default model (Google AI Studio default)
  const modelName = (process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim().replace(/\/+$/, '');

  if (!apiKey || apiKey === 'replace_with_google_ai_studio_api_key' || apiKey === '') {
    return {
      genAI: null,
      models: null,
      modelName,
      configError: 'GEMINI_API_KEY is not configured or contains a placeholder'
    };
  }

  try {
    const genAI = new GoogleGenAI({ apiKey });
    const models = genAI.models;

    return {
      genAI,
      models,
      modelName,
      configError: null
    };
  } catch (error) {
    return {
      genAI: null,
      models: null,
      modelName,
      configError: `Failed to initialize Gemini AI: ${error.message}`
    };
  }
}

module.exports = { getGeminiConfig };