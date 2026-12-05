const { z } = require('zod');

const TASK_STATUS_VALUES = ['todo', 'in-progress', 'review', 'done'];
const TASK_PRIORITY_VALUES = ['low', 'medium', 'high', 'critical'];
const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

/**
 * Helper schema for optional/nullable MongoDB ObjectId
 */
const nullableObjectIdSchema = (fieldName) =>
  z
    .union([
      z.string().regex(OBJECT_ID_REGEX, `Invalid ${fieldName}`),
      z.null(),
      z.literal('').transform(() => null),
    ])
    .optional();

/**
 * Helper schema for optional/nullable Date
 */
const nullableDateSchema = z
  .union([z.string(), z.number(), z.date(), z.null()])
  .optional()
  .refine(
    (val) => {
      if (val === null || val === undefined || val === '') return true;
      const d = new Date(val);
      return !isNaN(d.getTime());
    },
    { message: 'Invalid due date' }
  )
  .transform((val) => {
    if (val === null || val === undefined || val === '') return null;
    return new Date(val);
  });

/**
 * Zod schema for Task Creation
 * Validates payload for POST /api/tasks
 */
const createTaskSchema = z
  .object({
    title: z
      .string({
        required_error: 'Task title is required',
        invalid_type_error: 'Task title must be a string',
      })
      .trim()
      .min(1, 'Task title is required')
      .max(200, 'Task title must be at most 200 characters'),
    description: z
      .string({ invalid_type_error: 'Task description must be a string' })
      .trim()
      .max(2000, 'Task description must be at most 2000 characters')
      .optional()
      .default(''),
    status: z
      .enum(TASK_STATUS_VALUES, {
        errorMap: () => ({ message: 'Invalid task status' }),
      })
      .optional()
      .default('todo'),
    priority: z
      .enum(TASK_PRIORITY_VALUES, {
        errorMap: () => ({ message: 'Invalid task priority' }),
      })
      .optional()
      .default('medium'),
    projectId: nullableObjectIdSchema('project ID').default(null),
    assigneeId: nullableObjectIdSchema('assignee ID').default(null),
    dueDate: nullableDateSchema.default(null),
    position: z
      .number({ invalid_type_error: 'Invalid position value' })
      .min(0, 'Position must be non-negative')
      .optional()
      .default(0),
  })
  .strict();

/**
 * Zod schema for Task Update
 * Validates payload for PUT /api/tasks/:id
 */
const updateTaskSchema = z
  .object({
    title: z
      .string({ invalid_type_error: 'Task title must be a string' })
      .trim()
      .min(1, 'Task title cannot be empty')
      .max(200, 'Task title must be at most 200 characters')
      .optional(),
    description: z
      .string({ invalid_type_error: 'Task description must be a string' })
      .trim()
      .max(2000, 'Task description must be at most 2000 characters')
      .optional(),
    status: z
      .enum(TASK_STATUS_VALUES, {
        errorMap: () => ({ message: 'Invalid task status' }),
      })
      .optional(),
    priority: z
      .enum(TASK_PRIORITY_VALUES, {
        errorMap: () => ({ message: 'Invalid task priority' }),
      })
      .optional(),
    projectId: nullableObjectIdSchema('project ID'),
    assigneeId: nullableObjectIdSchema('assignee ID'),
    dueDate: nullableDateSchema,
    position: z
      .number({ invalid_type_error: 'Invalid position value' })
      .min(0, 'Position must be non-negative')
      .optional(),
  })
  .strict();

module.exports = {
  createTaskSchema,
  updateTaskSchema,
  TASK_STATUS_VALUES,
  TASK_PRIORITY_VALUES,
};
