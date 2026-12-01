const mongoose = require('mongoose');
const Task = require('../models/Task');

/**
 * Helper to validate MongoDB ObjectId
 */
function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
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

    // Extract and validate input
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const description =
      typeof req.body.description === 'string' ? req.body.description.trim() : '';
    const status = req.body.status || 'todo';
    const priority = req.body.priority || 'medium';
    const projectId = req.body.projectId
      ? mongoose.Types.ObjectId(req.body.projectId)
      : null;
    const assigneeId = req.body.assigneeId ? mongoose.Types.ObjectId(req.body.assigneeId) : null;
    const dueDate = req.body.dueDate ? new Date(req.body.dueDate) : null;
    const position = req.body.position || 0;

    // Validate title (required)
    if (!title || title.length === 0) {
      return res.status(400).json({ message: 'Task title is required' });
    }

    // Validate status
    const validStatuses = ['todo', 'in-progress', 'review', 'done'];
    if (status !== 'todo' && !validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid task status' });
    }

    // Validate priority
    const validPriorities = ['low', 'medium', 'high', 'critical'];
    if (priority !== 'medium' && !validPriorities.includes(priority)) {
      return res.status(400).json({ message: 'Invalid task priority' });
    }

    // Validate dueDate if provided
    if (dueDate && (isNaN(dueDate.getTime()) || dueDate instanceof Date === false)) {
      return res.status(400).json({ message: 'Invalid due date' });
    }

    // Validate position
    if (typeof position !== 'number' || position < 0) {
      return res.status(400).json({ message: 'Invalid position value' });
    }

    // Create task with authorId from authenticated user
    const task = await Task.create({
      title,
      description,
      status,
      priority,
      projectId,
      assigneeId,
      authorId: userId, // ALWAYS from req.user, never from request body
      dueDate,
      position,
    });

    return res.status(201).json({
      message: 'Task created successfully',
      task,
    });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    if (err instanceof mongoose.Error.CastError) {
      return res.status(400).json({ message: 'Invalid ID format' });
    }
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
    if (err instanceof mongoose.Error.CastError) {
      return res.status(400).json({ message: 'Invalid task ID' });
    }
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

    // Extract and validate input fields
    const updateData = {};

    if (req.body.title !== undefined) {
      const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
      if (!title || title.length === 0) {
        return res.status(400).json({ message: 'Task title cannot be empty' });
      }
      if (title.length > 200) {
        return res.status(400).json({ message: 'Task title must be at most 200 characters' });
      }
      updateData.title = title;
    }

    if (req.body.description !== undefined) {
      const description =
        typeof req.body.description === 'string' ? req.body.description.trim() : '';
      if (description.length > 2000) {
        return res.status(400).json({ message: 'Task description must be at most 2000 characters' });
      }
      updateData.description = description;
    }

    if (req.body.status !== undefined) {
      const validStatuses = ['todo', 'in-progress', 'review', 'done'];
      if (!validStatuses.includes(req.body.status)) {
        return res.status(400).json({ message: 'Invalid task status' });
      }
      updateData.status = req.body.status;
    }

    if (req.body.priority !== undefined) {
      const validPriorities = ['low', 'medium', 'high', 'critical'];
      if (!validPriorities.includes(req.body.priority)) {
        return res.status(400).json({ message: 'Invalid task priority' });
      }
      updateData.priority = req.body.priority;
    }

    if (req.body.projectId !== undefined) {
      if (req.body.projectId === null || req.body.projectId === '') {
        updateData.projectId = null;
      } else {
        if (!isValidObjectId(req.body.projectId)) {
          return res.status(400).json({ message: 'Invalid project ID' });
        }
        updateData.projectId = mongoose.Types.ObjectId(req.body.projectId);
      }
    }

    if (req.body.assigneeId !== undefined) {
      if (req.body.assigneeId === null || req.body.assigneeId === '') {
        updateData.assigneeId = null;
      } else {
        if (!isValidObjectId(req.body.assigneeId)) {
          return res.status(400).json({ message: 'Invalid assignee ID' });
        }
        updateData.assigneeId = mongoose.Types.ObjectId(req.body.assigneeId);
      }
    }

    if (req.body.dueDate !== undefined) {
      if (req.body.dueDate === null || req.body.dueDate === '') {
        updateData.dueDate = null;
      } else {
        const dueDate = new Date(req.body.dueDate);
        if (isNaN(dueDate.getTime())) {
          return res.status(400).json({ message: 'Invalid due date' });
        }
        updateData.dueDate = dueDate;
      }
    }

    if (req.body.position !== undefined) {
      const position = Number(req.body.position);
      if (isNaN(position) || position < 0) {
        return res.status(400).json({ message: 'Invalid position value' });
      }
      updateData.position = position;
    }

    // NEVER allow updating authorId - ownership must remain unchanged
    // The following line intentionally does nothing to prevent ownership transfer:
    // Update does NOT include: updateData.authorId = req.user.userId;

    // Update the task
    Object.assign(task, updateData);
    await task.save();

    return res.status(200).json({
      message: 'Task updated successfully',
      task,
    });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    if (err instanceof mongoose.Error.CastError) {
      return res.status(400).json({ message: 'Invalid ID format' });
    }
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
    if (err instanceof mongoose.Error.CastError) {
      return res.status(400).json({ message: 'Invalid task ID' });
    }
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