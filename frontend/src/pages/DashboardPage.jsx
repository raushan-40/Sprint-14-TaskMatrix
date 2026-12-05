import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createTask, getAuthenticatedTasks, updateTask, deleteTask, createCheckoutSession, suggestTaskSubsteps } from '../services/api';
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

  // Edit task state
  const [editingTask, setEditingTask] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editError, setEditError] = useState(null);
  const [editFormData, setEditFormData] = useState({
    title: '',
    description: '',
    status: 'todo',
    priority: 'medium',
    dueDate: '',
  });

  // Form state
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    status: 'todo',
    priority: 'medium',
    dueDate: '',
  });

  // AI sub-step generation state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState(null);
  const [aiSuggestions, setAiSuggestions] = useState(null);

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

      // Clear AI state on successful task creation
      setAiSuggestions(null);
      setAiError(null);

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
    setAiSuggestions(null);
    setAiError(null);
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

  // Handle opening edit modal
  function handleEditTask(task) {
    setEditingTask(task);
    setEditFormData({
      title: task.title || '',
      description: task.description || '',
      status: task.status || 'todo',
      priority: task.priority || 'medium',
      dueDate: task.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : '',
    });
    setEditError(null);
  }

  // Handle closing edit modal
  function handleCloseEdit() {
    setEditingTask(null);
    setIsEditing(false);
    setEditError(null);
    setEditFormData({
      title: '',
      description: '',
      status: 'todo',
      priority: 'medium',
      dueDate: '',
    });
  }

  // Handle edit form input changes
  function handleEditInputChange(e) {
    const { name, value } = e.target;
    setEditFormData((prev) => ({ ...prev, [name]: value }));
  }

  // Validate edit form before submission
  function validateEditForm() {
    if (!editFormData.title.trim() || editFormData.title.trim().length === 0) {
      return 'Title is required';
    }
    if (editFormData.title.length > 200) {
      return 'Title must be 200 characters or less';
    }
    if (editFormData.description && editFormData.description.length > 2000) {
      return 'Description must be 2000 characters or less';
    }
    if (editFormData.dueDate && new Date(editFormData.dueDate) < new Date()) {
      return 'Due date cannot be in the past';
    }
    return null;
  }

  // Handle edit form submission
  async function handleUpdateTask(e) {
    e.preventDefault();

    const validationError = validateEditForm();
    if (validationError) {
      setEditError(validationError);
      return;
    }

    if (!editingTask) return;

    setIsEditing(true);
    setEditError(null);

    try {
      const taskPayload = {
        title: editFormData.title.trim(),
        description: editFormData.description.trim() || '',
        status: editFormData.status,
        priority: editFormData.priority,
      };

      // Add dueDate only if provided
      if (editFormData.dueDate) {
        taskPayload.dueDate = new Date(editFormData.dueDate);
      }

      const data = await updateTask(editingTask.id, taskPayload);

      // Optimistically update the task in local state
      setTasks((prev) =>
        prev.map((task) =>
          task.id === editingTask.id ? { ...task, ...data.task } : task
        )
      );

      handleCloseEdit();
    } catch (err) {
      setEditError(err.message || 'Failed to update task');
    } finally {
      setIsEditing(false);
    }
  }

  // Delete task state
  const [pendingDeleteTask, setPendingDeleteTask] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Checkout state
  const [isRedirecting, setIsRedirecting] = useState(false);

  // Handle opening delete confirmation
  function handleDeleteTask(task) {
    setPendingDeleteTask(task);
    setShowDeleteConfirm(true);
  }

  // Handle closing delete confirmation
  function handleCloseDeleteConfirm() {
    setPendingDeleteTask(null);
    setShowDeleteConfirm(false);
  }

  // Handle deleting the task with optimistic update
  async function confirmDelete() {
    if (!pendingDeleteTask) return;

    const taskToDelete = pendingDeleteTask;

    // Optimistic update: immediately remove from UI
    setTasks((prev) => prev.filter((t) => t.id !== taskToDelete.id));

    // Close confirmation
    setShowDeleteConfirm(false);
    setPendingDeleteTask(null);

    try {
      await deleteTask(taskToDelete.id);
      // Success - task is already removed from UI
    } catch (err) {
      // Rollback: restore only the deleted task using functional update
      // This avoids overwriting any unrelated state changes that occurred
      // while the DELETE request was pending
      setTasks((prev) => {
        const restored = [...prev];
        // Find the correct insertion index to maintain order
        const insertIndex = restored.findIndex((t) => {
          const taskDate = new Date(t.createdAt || t.updatedAt);
          const deleteDate = new Date(taskToDelete.createdAt || taskToDelete.updatedAt);
          return taskDate < deleteDate;
        });
        if (insertIndex === -1) {
          restored.push(taskToDelete);
        } else {
          restored.splice(insertIndex, 0, taskToDelete);
        }
        return restored;
      });
      setError(err.message || 'Failed to delete task');
    }
  }

  // Handle upgrade to Pro checkout
  async function handleUpgradeToPro() {
    if (isRedirecting) return;

    setIsRedirecting(true);
    setError(null);

    try {
      const data = await createCheckoutSession();

      if (data && data.url && typeof data.url === 'string' && data.url.startsWith('https://checkout.stripe.com')) {
        window.location.assign(data.url);
      } else {
        setError('Invalid checkout URL received from server');
      }
    } catch (err) {
      setError(err.message || 'Failed to initiate checkout');
    } finally {
      setIsRedirecting(false);
    }
  }

  // Handle AI sub-step generation
  async function handleGenerateSubsteps() {
    if (aiLoading) return;

    const title = newTask.title.trim();
    if (!title) {
      setAiError('Please enter a task title first');
      return;
    }

    setAiLoading(true);
    setAiError(null);
    setAiSuggestions(null);

    try {
      const payload = { title };
      if (newTask.description && newTask.description.trim()) {
        payload.description = newTask.description.trim();
      }

      const data = await suggestTaskSubsteps(payload);
      const substeps = data && data.data && Array.isArray(data.data.substeps) ? data.data.substeps : [];

      if (substeps.length === 0) {
        setAiError('No suggestions were generated. Try adding more detail to the task.');
      } else {
        setAiSuggestions(substeps);
      }
    } catch (err) {
      const message = err && err.message ? err.message : 'Failed to generate suggestions';
      setAiError(message);
    } finally {
      setAiLoading(false);
    }
  }

  // Dismiss AI suggestions
  function handleDismissSuggestions() {
    setAiSuggestions(null);
    setAiError(null);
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
        <div className="dashboard-header-actions">
          <button
            type="button"
            className="secondary-btn"
            onClick={handleUpgradeToPro}
            disabled={isRedirecting || !isAuthenticated}
            aria-label="Upgrade to Pro"
          >
            {isRedirecting ? 'Redirecting to checkout...' : 'Upgrade to Pro'}
          </button>
          <button type="button" className="secondary-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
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

              {/* AI Sub-step Generation */}
              <div className="ai-section">
                <button
                  type="button"
                  className="secondary-btn ai-btn"
                  onClick={handleGenerateSubsteps}
                  disabled={aiLoading || !newTask.title.trim()}
                  aria-busy={aiLoading}
                >
                  {aiLoading ? 'Generating...' : 'Generate AI Sub-steps'}
                </button>
              </div>

              {/* AI Suggestions Display */}
              {aiError && (
                <p className="form-error ai-error">{aiError}</p>
              )}

              {aiSuggestions && aiSuggestions.length > 0 && (
                <div className="ai-suggestions">
                  <div className="ai-suggestions-header">
                    <span>Suggested Sub-steps</span>
                    <button
                      type="button"
                      className="ai-dismiss-btn"
                      onClick={handleDismissSuggestions}
                      aria-label="Dismiss suggestions"
                    >
                      ×
                    </button>
                  </div>
                  <ul className="ai-suggestions-list">
                    {aiSuggestions.map((substep, index) => (
                      <li key={index} className="ai-suggestion-item">
                        <div className="ai-suggestion-title">{substep.title}</div>
                        {substep.description && (
                          <div className="ai-suggestion-description">{substep.description}</div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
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
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => handleEditTask(task)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => handleDeleteTask(task)}
                    aria-label="Delete task"
                  >
                    Delete
                  </button>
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

      {/* Edit Task Modal */}
      {editingTask && (
        <div className="task-edit-modal" onClick={handleCloseEdit}>
          <div className="task-edit-modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Edit Task</h3>
            <form onSubmit={handleUpdateTask}>
              <div className="form-group">
                <label htmlFor="edit-title">Title *</label>
                <input
                  type="text"
                  id="edit-title"
                  name="title"
                  value={editFormData.title}
                  onChange={handleEditInputChange}
                  placeholder="Task title"
                  maxLength="200"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="edit-description">Description</label>
                <textarea
                  id="edit-description"
                  name="description"
                  value={editFormData.description}
                  onChange={handleEditInputChange}
                  placeholder="Task description (optional)"
                  rows="3"
                  maxLength="2000"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="edit-status">Status</label>
                  <select
                    id="edit-status"
                    name="status"
                    value={editFormData.status}
                    onChange={handleEditInputChange}
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>{getStatusLabel(s)}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="edit-priority">Priority</label>
                  <select
                    id="edit-priority"
                    name="priority"
                    value={editFormData.priority}
                    onChange={handleEditInputChange}
                  >
                    {PRIORITY_OPTIONS.map((p) => (
                      <option key={p} value={p}>{getPriorityLabel(p)}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="edit-dueDate">Due Date (optional)</label>
                <input
                  type="date"
                  id="edit-dueDate"
                  name="dueDate"
                  value={editFormData.dueDate}
                  onChange={handleEditInputChange}
                />
              </div>

              {editError && (
                <p className="form-error">{editError}</p>
              )}

              <div className="form-actions">
                <button type="submit" className="primary-btn" disabled={isEditing}>
                  {isEditing ? 'Updating...' : 'Update Task'}
                </button>
                <button type="button" className="secondary-btn" onClick={handleCloseEdit}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && pendingDeleteTask && (
        <div className="task-delete-confirm-modal" onClick={handleCloseDeleteConfirm}>
          <div className="task-delete-confirm-modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Delete Task</h3>
            <p>Are you sure you want to delete the task "<strong>{pendingDeleteTask.title}</strong>"?</p>
            <p>This action cannot be undone.</p>
            <div className="form-actions">
              <button type="button" className="secondary-btn" onClick={handleCloseDeleteConfirm}>
                Cancel
              </button>
              <button type="button" className="secondary-btn" onClick={confirmDelete}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}