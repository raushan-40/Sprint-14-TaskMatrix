/**
 * Reusable Express validation middleware using Zod schemas.
 * Validates req.body against the provided Zod schema.
 *
 * @param {import('zod').ZodSchema} schema - The Zod schema to validate req.body against
 * @returns {import('express').RequestHandler} Express middleware function
 */
function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body || {});

    if (!result.success) {
      const formattedErrors = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      }));

      const primaryMessage = formattedErrors[0]?.message || 'Invalid request payload';

      return res.status(400).json({
        success: false,
        message: primaryMessage,
        errors: formattedErrors,
      });
    }

    // Replace req.body with the sanitized, validated, and defaults-applied data
    req.body = result.data;
    return next();
  };
}

module.exports = validate;
