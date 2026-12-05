const { z } = require('zod');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Zod schema for User Registration
 * Validates payload for POST /api/auth/register
 */
const registerSchema = z
  .object({
    name: z
      .string({
        required_error: 'Name is required',
        invalid_type_error: 'Name must be a string',
      })
      .trim()
      .min(2, 'Name must be between 2 and 100 characters')
      .max(100, 'Name must be between 2 and 100 characters'),
    email: z
      .string({
        required_error: 'Email is required',
        invalid_type_error: 'Email must be a string',
      })
      .trim()
      .toLowerCase()
      .min(1, 'Email is required')
      .regex(EMAIL_REGEX, 'Please provide a valid email address'),
    password: z
      .string({
        required_error: 'Password is required',
        invalid_type_error: 'Password must be a string',
      })
      .min(8, 'Password must be at least 8 characters long')
      .max(128, 'Password must be at most 128 characters long'),
  })
  .strict();

/**
 * Zod schema for User Login
 * Validates payload for POST /api/auth/login
 */
const loginSchema = z
  .object({
    email: z
      .string({
        required_error: 'Email is required',
        invalid_type_error: 'Email must be a string',
      })
      .trim()
      .toLowerCase()
      .min(1, 'Email is required')
      .regex(EMAIL_REGEX, 'Please provide a valid email address'),
    password: z
      .string({
        required_error: 'Password is required',
        invalid_type_error: 'Password must be a string',
      })
      .min(1, 'Password is required'),
  })
  .strict();

module.exports = {
  registerSchema,
  loginSchema,
};
