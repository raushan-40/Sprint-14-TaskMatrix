const { z } = require('zod');

/**
 * Zod schema for AI Task Sub-step Generation
 * Validates payload for POST /api/ai/suggest
 */
const aiSuggestSchema = z
  .object({
    title: z
      .string({
        required_error: 'Task title is required',
        invalid_type_error: 'Task title must be a string',
      })
      .trim()
      .min(1, 'Task title cannot be empty')
      .max(200, 'Task title must be at most 200 characters'),
    description: z
      .string({
        invalid_type_error: 'Task description must be a string',
      })
      .trim()
      .max(2000, 'Task description must be at most 2000 characters')
      .optional()
      .or(z.literal('')),
  })
  .strict();

/**
 * Zod schema for AI response validation
 * Ensures the model returned the expected structure
 */
const aiResponseSchema = z.object({
  substeps: z.array(
    z.object({
      title: z.string().min(1).max(200),
      description: z.string().max(1000).optional(),
    })
  ).min(1).max(10),
});

module.exports = {
  aiSuggestSchema,
  aiResponseSchema,
};
