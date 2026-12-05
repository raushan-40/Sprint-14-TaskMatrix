const mongoose = require('mongoose');
const Task = require('../models/Task');

/**
 * Helper to validate MongoDB ObjectId format (24 hex characters)
 */
function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) && String(id).length === 24;
}

/**
 * Helper to safely convert a string to ObjectId
 * Returns null if conversion would fail
 */
function safeObjectId(id) {
  if (!id || !isValidObjectId(id)) {
    return null;
  }
  try {
    return new mongoose.Types.ObjectId(id);
  } catch {
    return null;
  }
}

/**
 * Helper to check if user owns the task
 */
function isTaskOwner(task, userId) {
  return task && task.authorId && task.authorId.toString() === userId.toString();
}

/**
 * CREATE TASK
 * POST /api/tasks
 */
async function createTask(req, res, next) {
  try {
    const userId = req.user.userId;

    // Input has already been validated and sanitized by the Zod middleware
    // req.body contains trimmed strings, normalized null values, and proper types
    const { title, description, status, priority, projectId, assigneeId, dueDate, position } =
      req.body;

    // Create task with authorId from authenticated user
    const task = await Task.create({
      title,
      description,
      status,
      priority,
      projectId: projectId ?? null,
      assigneeId: assigneeId ?? null,
      authorId: userId, // ALWAYS from req.user, never from request body
      dueDate: dueDate ?? null,
      position: position ?? 0,
    });

    return res.status(201).json({
      message: 'Task created successfully',
      task,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * READ TASKS
 * GET /api/tasks
 */
async function getTasks(req, res, next) {
  try {
    const userId = req.user.userId;

    // Only return tasks owned by the authenticated user
    const tasks = await Task.find({ authorId: userId }).sort({ createdAt: -1 });

    return res.status(200).json({
      message: 'Tasks retrieved successfully',
      tasks,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * READ SINGLE TASK
 * GET /api/tasks/:id
 */
async function getTaskById(req, res, next) {
  try {
    const userId = req.user.userId;
    const taskId = req.params.id;

    // Validate ObjectId
    if (!isValidObjectId(taskId)) {
      return res.status(400).json({ message: 'Invalid task ID' });
    }

    const task = await Task.findById(taskId);

    // Task not found
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    // Ownership check - only author can view
    if (!isTaskOwner(task, userId)) {
      return res.status(403).json({ message: 'Access denied to this task' });
    }

    return res.status(200).json({
      message: 'Task retrieved successfully',
      task,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * UPDATE TASK
 * PUT /api/tasks/:id
 */
async function updateTask(req, res, next) {
  try {
    const userId = req.user.userId;
    const taskId = req.params.id;

    // Validate ObjectId
    if (!isValidObjectId(taskId)) {
      return res.status(400).json({ message: 'Invalid task ID' });
    }

    const task = await Task.findById(taskId);

    // Task not found
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    // Ownership check
    if (!isTaskOwner(task, userId)) {
      return res.status(403).json({ message: 'You can only update your own tasks' });
    }

    // Input has already been validated and sanitized by the Zod middleware
    // Only update fields that were provided
    const { title, description, status, priority, projectId, assigneeId, dueDate, position } =
      req.body;

    if (title !== undefined) task.title = title;
    if (description !== undefined) task.description = description;
    if (status !== undefined) task.status = status;
    if (priority !== undefined) task.priority = priority;
    if (projectId !== undefined) task.projectId = projectId;
    if (assigneeId !== undefined) task.assigneeId = assigneeId;
    if (dueDate !== undefined) task.dueDate = dueDate;
    if (position !== undefined) task.position = position;

    await task.save();

    return res.status(200).json({
      message: 'Task updated successfully',
      task,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE TASK
 * DELETE /api/tasks/:id
 */
async function deleteTask(req, res, next) {
  try {
    const userId = req.user.userId;
    const taskId = req.params.id;

    // Validate ObjectId
    if (!isValidObjectId(taskId)) {
      return res.status(400).json({ message: 'Invalid task ID' });
    }

    const task = await Task.findById(taskId);

    // Task not found
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    // Ownership check - only author can delete
    if (!isTaskOwner(task, userId)) {
      return res.status(403).json({ message: 'You can only delete your own tasks' });
    }

    await task.deleteOne();

    return res.status(200).json({
      message: 'Task deleted successfully',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createTask,
  getTasks,
  getTaskById,
  updateTask,
  deleteTask,
};