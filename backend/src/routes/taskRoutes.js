const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const { createTaskSchema, updateTaskSchema } = require('../schemas/taskSchema');
const {
  createTask,
  getTasks,
  getTaskById,
  updateTask,
  deleteTask,
} = require('../controllers/taskController');

const router = express.Router();

/**
 * Task CRUD endpoints
 * All routes are protected by JWT authentication middleware
 */
router.post('/', authMiddleware, validate(createTaskSchema), createTask);
router.get('/', authMiddleware, getTasks);
router.get('/:id', authMiddleware, getTaskById);
router.put('/:id', authMiddleware, validate(updateTaskSchema), updateTask);
router.delete('/:id', authMiddleware, deleteTask);

module.exports = router;