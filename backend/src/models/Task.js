const mongoose = require('mongoose');

const TASK_STATUS_VALUES = ['todo', 'in-progress', 'review', 'done'];
const TASK_PRIORITY_VALUES = ['low', 'medium', 'high', 'critical'];

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      minlength: [1, 'Task title must be at least 1 character'],
      maxlength: [200, 'Task title must be at most 200 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Task description must be at most 2000 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: TASK_STATUS_VALUES,
        message: 'Status must be one of: todo, in-progress, review, done',
      },
      default: 'todo',
    },
    priority: {
      type: String,
      enum: {
        values: TASK_PRIORITY_VALUES,
        message: 'Priority must be one of: low, medium, high, critical',
      },
      default: 'medium',
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
    },
    assigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Task author is required'],
      index: true,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    position: {
      type: Number,
      default: 0,
      min: [0, 'Position must be non-negative'],
    },
  },
  {
    timestamps: true,
  }
);

// Index for efficient queries by author and project
taskSchema.index({ authorId: 1, createdAt: -1 });
taskSchema.index({ projectId: 1, status: 1 });

/**
 * Returns task data without internal fields
 */
taskSchema.methods.toJSON = function () {
  const obj = this.toObject();
  obj.id = obj._id;
  delete obj._id;
  delete obj.__v;
  return obj;
};

const Task = mongoose.models.Task || mongoose.model('Task', taskSchema);

module.exports = Task;
module.exports.TASK_STATUS_VALUES = TASK_STATUS_VALUES;
module.exports.TASK_PRIORITY_VALUES = TASK_PRIORITY_VALUES;