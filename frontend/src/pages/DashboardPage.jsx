import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createTask, getAuthenticatedTasks } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();

  // Task state
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Create task state
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Form state
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    status: 'todo',
    priority: 'medium',
    dueDate: '',
  });

  // Fetch tasks when authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      setTasks([]);
      return;
    }

    async function fetchTasks() {
      setLoading(true);
      setError(null);
      try {
        const data = await getAuthenticatedTasks();
        setTasks(data.tasks || []);
      } catch (err) {
        setError(err.message || 'Failed to load tasks');
        setTasks([]);
      } finally {
        setLoading(false);
      }
    }

    fetchTasks();
  }, [isAuthenticated]);

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  function handleRetry() {
    // Re-trigger fetch by clearing error - the useEffect will pick up isAuthenticated
    setError(null);
  }

  const displayName = user && user.name ? user.name : 'Team Member';

  // Validation constants
  const STATUS_OPTIONS = ['todo', 'in-progress', 'review', 'done'];
  const PRIORITY_OPTIONS = ['low', 'medium', 'high', 'critical'];

  // Handle form input changes
  function handleInputChange(e) {
    const { name, value } = e.target;
    setNewTask((prev) => ({ ...prev, [name]: value }));
  }

  // Validate form before submission
  function validateForm() {
    if (!newTask.title.trim() || newTask.title.trim().length === 0) {
      return 'Title is required';
    }
    if (newTask.title.length > 200) {
      return 'Title must be 200 characters or less';
    }
    if (newTask.description && newTask.description.length > 2000) {
      return 'Description must be 2000 characters or less';
    }
    if (newTask.dueDate && new Date(newTask.dueDate) < new Date()) {
      return 'Due date cannot be in the past';
    }
    return null;
  }

  // Handle form submission
  async function handleCreateTask(e) {
    e.preventDefault();

    const validationError = validateForm();
    if (validationError) {
      setCreateError(validationError);
      return;
    }

    setIsCreating(true);
    setCreateError(null);

    try {
      const taskPayload = {
        title: newTask.title.trim(),
        description: newTask.description.trim() || '',
        status: newTask.status,
        priority: newTask.priority,
      };

      // Add dueDate only if provided
      if (newTask.dueDate) {
        taskPayload.dueDate = new Date(newTask.dueDate);
      }

      const data = await createTask(taskPayload);

      // Optimistically add the new task to the local state
      setTasks((prev) => [data.task, ...prev]);

      // Reset form
      setNewTask({
        title: '',
        description: '',
        status: 'todo',
        priority: 'medium',
        dueDate: '',
      });
      setShowCreateForm(false);
    } catch (err) {
      setCreateError(err.message || 'Failed to create task');
    } finally {
      setIsCreating(false);
    }
  }

  // Cancel and close the create form
  function handleCancelCreate() {
    setShowCreateForm(false);
    setCreateError(null);
    setNewTask({
      title: '',
      description: '',
      status: 'todo',
      priority: 'medium',
      dueDate: '',
    });
  }

  // Toggle the create form
  function toggleCreateForm() {
    setShowCreateForm((prev) => !prev);
    setCreateError(null);
  }

  // Date formatting helper
  function formatDate(date) {
    if (!date) return '—';
    const d = new Date(date);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString();
  }

  // Priority display
  function getPriorityLabel(priority) {
    const labels = {
      low: 'Low',
      medium: 'Medium',
      high: 'High',
      critical: 'Critical',
    };
    return labels[priority] || 'Medium';
  }

  // Status display
  function getStatusLabel(status) {
    const labels = {
      todo: 'To Do',
      'in-progress': 'In Progress',
      review: 'In Review',
      done: 'Done',
    };
    return labels[status] || '—';
  }

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <div>
          <h1 className="dashboard-brand">TaskMatrix</h1>
          <p className="dashboard-welcome">Welcome, {displayName}</p>
        </div>
        <button type="button" className="secondary-btn" onClick={handleLogout}>
          Logout
        </button>
      </header>

      <section className="dashboard-card">
        <div className="dashboard-header-between">
          <h2>My Tasks</h2>
          <button
            type="button"
            className="primary-btn"
            onClick={toggleCreateForm}
            disabled={isCreating}
          >
            {isCreating ? 'Creating...' : 'Add Task'}
          </button>
        </div>

        {/* Create Task Form */}
        {showCreateForm && isAuthenticated && (
          <div className="task-create-form">
            <form onSubmit={handleCreateTask}>
              <div className="form-group">
                <label htmlFor="title">Title *</label>
                <input
                  type="text"
                  id="title"
                  name="title"
                  value={newTask.title}
                  onChange={handleInputChange}
                  placeholder="Task title"
                  maxLength="200"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="description">Description</label>
                <textarea
                  id="description"
                  name="description"
                  value={newTask.description}
                  onChange={handleInputChange}
                  placeholder="Task description (optional)"
                  rows="3"
                  maxLength="2000"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="status">Status</label>
                  <select
                    id="status"
                    name="status"
                    value={newTask.status}
                    onChange={handleInputChange}
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>{getStatusLabel(s)}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="priority">Priority</label>
                  <select
                    id="priority"
                    name="priority"
                    value={newTask.priority}
                    onChange={handleInputChange}
                  >
                    {PRIORITY_OPTIONS.map((p) => (
                      <option key={p} value={p}>{getPriorityLabel(p)}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="dueDate">Due Date (optional)</label>
                <input
                  type="date"
                  id="dueDate"
                  name="dueDate"
                  value={newTask.dueDate}
                  onChange={handleInputChange}
                />
              </div>

              {createError && (
                <p className="form-error">{createError}</p>
              )}

              <div className="form-actions">
                <button type="submit" className="primary-btn" disabled={isCreating}>
                  {isCreating ? 'Creating...' : 'Create Task'}
                </button>
                <button type="button" className="secondary-btn" onClick={handleCancelCreate}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {loading && (
          <p className="dashboard-loading">Loading tasks...</p>
        )}

        {error && (
          <div className="dashboard-error">
            <p>{error}</p>
            <button type="button" className="primary-btn" onClick={handleRetry}>
              Retry
            </button>
          </div>
        )}

        {!loading && !error && tasks.length === 0 && isAuthenticated && (
          <p className="dashboard-empty">
            No tasks yet. Create your first task to get started.
          </p>
        )}

        {!loading && !error && tasks.length > 0 && (
          <div className="task-list">
            {tasks.map((task) => (
              <div key={task.id} className="task-item">
                <div className="task-header">
                  <h3 className="task-title">{task.title || 'Untitled'}</h3>
                  <span className={`task-priority task-priority--${task.priority || 'medium'}`}>
                    {getPriorityLabel(task.priority)}
                  </span>
                </div>
                <p className="task-status">
                  Status: <strong>{getStatusLabel(task.status)}</strong>
                </p>
                {task.description && (
                  <p className="task-description">{task.description}</p>
                )}
                <div className="task-footer">
                  <span className="task-due">
                    Due: {formatDate(task.dueDate)}
                  </span>
                  <span className="task-created">
                    Created: {formatDate(task.createdAt)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {!isAuthenticated && (
          <p className="dashboard-hint">
            You are viewing the basic dashboard placeholder. <Link to="/login">Go to Login</Link> or{' '}
            <Link to="/register">Register</Link> to start a session.
          </p>
        )}
      </section>
    </main>
  );
}