✅ **Dedicated test database requirement** - Production detection patterns unchanged  

### Verification

After this correction, the test script will:
1. Load environment variables from `backend/.env` if not already set via process env
2. Still require `TEST_MONGODB_URI` to be defined (either from .env or command line)
3. Still refuse to run with production database URIs
4. Still properly clean up all test-created records
5. Still exit with code 1 on test failures

---

## Sprint 15 — Phase 1: Security Verification Audit

### Prompt (Sprint 15 Final Step 1B)
# Sprint 15 — Step 1B
# Final Phase 1 Security Verification - Task CRUD Implementation
(Verify the Sprint 15 backend CRUD implementation against 10 security requirements without modifying code or executing destructive tests. Inspect: src/scripts/testTaskCRUD.js, src/middleware/authMiddleware.js, src/controllers/taskController.js, src/models/Task.js, src/routes/taskRoutes.js. Report PASS/VERIFIED BY CODE/NOT VERIFIED for each of the 10 requirements. Do not make any code changes or run tests. This is a security audit verification step.)

### Security Requirements Verification

| # | Requirement | Status | Evidence |
|---|-------------|--------|----------|
| 1 | User B cannot update User A's task through PUT | **VERIFIED BY CODE** | `taskController.js:156-176` - Ownership check `if (!isTaskOwner(task, userId))` returns 403 before update |
| 2 | User B cannot delete User A's task through DELETE | **VERIFIED BY CODE** | `taskController.js:286-306` - Ownership check `if (!isTaskOwner(task, userId))` returns 403 before deletion |
| 3 | Missing JWT returns 401 | **VERIFIED BY CODE** | `authMiddleware.js:8-45` - Missing `authHeader` returns `res.status(401)` |
| 4 | Invalid JWT returns 401 | **VERIFIED BY CODE** | `authMiddleware.js:47-58` - JWT verification failure in try/catch returns 401 |
| 5 | Expired JWT returns 401 | **VERIFIED BY CODE** | `authMiddleware.js:47-58` - `jsonwebtoken.verify()` throws on expired tokens, caught and returns 401 |
| 6 | Task ownership always derived from verified JWT | **VERIFIED BY CODE** | `taskController.js:74` - `authorId: userId` where `userId` comes from `req.user.userId` extracted from JWT |
| 7 | PUT cannot change authorId | **VERIFIED BY CODE** | `taskController.js:259-261` - Update operation never includes `authorId` in `updateData` |
| 8 | GET /api/tasks returns only authenticated user's tasks | **VERIFIED BY CODE** | `taskController.js:98-103` - Query `Task.find({ authorId: userId })` uses JWT-derived userId |
| 9 | Cleanup deletes only test-created records | **VERIFIED BY CODE** | `testTaskCRUD.js:107-118` - Cleanup uses precise filters `_id: { $in: testUserIds }` and test email addresses |
| 10 | Confirm previous test run completed cleanup | **NOT VERIFIED** | No execution evidence available; cleanup verification requires test execution |

### Summary

Nine of ten security requirements were **VERIFIED BY CODE** through static analysis of the implementation files. The tenth requirement could not be verified because no test execution was performed (per audit instructions).

### Security Design Patterns Confirmed

1. **JWT-derived identity only** - All authentication and authorization flows derive `userId` from the verified JWT payload via `req.user.userId`, never from request body, query, or URL parameters.

2. **Ownership enforcement** - Both `updateTask` and `deleteTask` perform ownership checks before allowing modifications, returning 403 Forbidden for unauthorized access.

3. **AuthorId immutability** - The `authorId` field cannot be modified through the PUT endpoint; ownership is never transferable via client-supplied data.

4. **Test isolation** - Test database isolation via `TEST_MONGODB_URI`, production URI pattern detection, and precise cleanup filters ensure no production data can be affected.

---

## Sprint 15 — Track B — Phase 2A: Frontend CRUD Integration Audit

### Prompt (Sprint 15 Phase 2A)

## Sprint 15 — Track B — Phase 2A
# Frontend CRUD Integration Audit

Act as a senior React and fullstack engineer.

We are continuing the existing TaskMatrix project from Sprint 14 and Sprint 15 Phase 1.

The secure backend CRUD pipeline has been implemented and its existing test suite reports 9 passed and 0 failed.

This task is a FRONTEND INSPECTION ONLY. Do not modify application code yet.

### 1. Frontend Inspection Results

**Frontend Folder Structure:**
```
frontend/
├── package.json
├── src/
│   ├── index.html
│   ├── main.jsx
│   ├── App.jsx
│   ├── index.css
│   ├── vite.config.js
│   ├── .env.example
│   ├── .env (exists with VITE_API_URL=http://localhost:5000)
│   ├── .gitignore
│   ├── context/
│   │   └── AuthContext.jsx
│   ├── pages/
│   │   ├── LoginPage.jsx
│   │   ├── RegisterPage.jsx
│   │   └── DashboardPage.jsx
│   └── services/
│       └── api.js
```

**Existing Dashboard Components** (`DashboardPage.jsx`):
- Present but contains only a **placeholder authentication status display**
- Shows "Authentication Session" header with session status message
- Displays "Welcome, {displayName}" personalized greeting
- Contains session status indicator (Active session token stored / No active session)
- **NO task list present**
- **NO task creation form present**
- **NO Edit or Delete buttons**
- No data fetching after authentication

**Existing React Router Configuration** (`App.jsx`):
- Routes: `/login`, `/register`, `/dashboard`, and redirect from `/`
- Protected route: `/dashboard` (only after authentication)

---

### 2. Backend API Contract Inspection

#### Task Model (`backend/src/models/Task.js`)

**Required Fields:**
- `title` (String, required, max 200 chars, trimmed)
- `authorId` (ObjectId, required, ref: 'User', indexed)

**Optional Fields:**
- `description` (String, trimmed, max 2000 chars, default: '')
- `status` (String, enum: 'todo' | 'in-progress' | 'review' | 'done', default: 'todo')
- `priority` (String, enum: 'low' | 'medium' | 'high' | 'critical', default: 'medium')
- `projectId` (ObjectId, ref: 'Project', default: null)
- `assigneeId` (ObjectId, ref: 'User', default: null)
- `dueDate` (Date, default: null)
- `position` (Number, min: 0, default: 0)

**Auto-generated Fields:**
- `id` (MongoDB _id mapped to id)
- `createdAt`, `updatedAt` (timestamps: true)

#### API Endpoints

| Endpoint | Method | Auth Required | Request Body Fields | Response |
|----------|--------|---------------|---------------------|----------|
| `/api/tasks` | POST | Yes | `title` (required), `description`, `status`, `priority`, `projectId`, `assigneeId`, `dueDate`, `position` | 201: `{ message: string, task: Task }` |
| `/api/tasks` | GET | Yes | - | 200: `{ message: string, tasks: Task[] }` |
| `/api/tasks/:id` | GET | Yes | - | 200: `{ message: string, task: Task }` or 404 |
| `/api/tasks/:id` | PUT | Yes | Any subset of task fields | 200: `{ message: string, task: Task }` |
| `/api/tasks/:id` | DELETE | Yes | - | 200: `{ message: string }` |

**Error Response Structure:**
```json
{ "message": "Error description" }
```

**Status Codes:**
- 200: Success (GET, PUT, DELETE)
- 201: Created (POST)
- 400: Bad Request (validation errors, invalid IDs)
- 401: Unauthorized (missing/invalid JWT)
- 403: Forbidden (ownership violation)
- 404: Not Found
- 500: Server Error

**Actual Ownership Behavior:**
- `authorId` is **always** derived from `req.user.userId` at controller level (controller.js:74)
- Never accepted from request body
- Cannot be modified via PUT endpoint (intentionally not included in updateData)
- GET /api/tasks returns only tasks where `authorId` matches authenticated user
- GET /api/tasks/:id, PUT /api/tasks/:id, DELETE /api/tasks/:id all check ownership

---

### 3. Existing React API Service Inspection

**File:** `frontend/src/services/api.js`

| Capability | Status | Details |
|------------|--------|---------|
| Reads VITE_API_URL | **PASS** | Line 1: `const API_BASE_URL = (import.meta.env.VITE_API_URL \|\| 'http://localhost:5000')` |
| Reads token from localStorage | **PASS** | Lines 8-15: `getStoredToken()` reads from `localStorage.getItem('token')` |
| Attaches Authorization: Bearer | **PASS** | Lines 20-33: `buildHeaders(true)` includes `headers.Authorization = 'Bearer ${token}'` |
| Provides task CRUD functions | **PASS** | Lines 145-163: `createTask`, `getAuthenticatedTasks`, `getTaskById`, `updateTask`, `deleteTask` (all with auth=true) |
| Handles HTTP errors | **PASS** | Lines 124-130: `handleResponse()` throws `Error(message)` for non-ok responses |
| Parses JSON correctly | **PASS** | Lines 116-122: Content-Type check and `response.json()` parsing |

**No duplicate API client exists** - The service is already well-structured with generic helpers and exported endpoint functions.

---

### 4. Dashboard Readiness Assessment

| Requirement | Status | Evidence |
|-------------|--------|----------|
| Task list or placeholder | **MISSING** | Dashboard shows only auth status, no task list component |
| Task creation form | **MISSING** | No form component exists in DashboardPage |
| Edit/Delete buttons | **MISSING** | No task table or list with action buttons |
| Tasks stored in React state | **NOT APPLICABLE** | No tasks are fetched or stored |
| Fetches data after authentication | **MISSING** | No useEffect or data fetching in DashboardPage |

---

### 5. Recommended Implementation Plan

**Phase 2B: Read and display authenticated tasks**
1. Add `useEffect` to `DashboardPage` to call `getAuthenticatedTasks()` on mount
2. Store tasks in React state (`useState([])`)
3. Display tasks in a list/table format (reuse existing CSS patterns)
4. Add empty state message when no tasks exist

**Phase 2C: Create tasks through React**
1. Add task creation form in DashboardPage
2. Fields: title (required), description, status, priority, dueDate
3. Call `createTask()` API on form submit
4. Optimistically update local state or refetch tasks list

**Phase 2D: Edit tasks using PUT**
1. Add edit modal or inline editing to task list
2. Implement `updateTask()` API call
3. Handle status (todo, in-progress, review, done) transitions
4. Handle priority changes (low, medium, high, critical)

**Phase 2E: Optimistic Delete with state filtering**
1. Add delete button to each task row
2. **Immediately filter deleted task from React state** (before DELETE response)
3. Call `deleteTask()` API (fire-and-forget)
4. If DELETE fails, restore the removed task to state and show error

**Phase 2F: Frontend-backend integration testing**
1. Manual end-to-end testing: CRUD flow
2. Authentication isolation testing
3. Ownership verification (attempting to modify another user's task)

---

### 6. Files Requiring Modification in Next Phase

| File | Changes Needed |
|------|----------------|
| `frontend/src/pages/DashboardPage.jsx` | Add task state, data fetching, task list display, form components |
| `frontend/src/index.css` | Add task list, table, and form styles (reuse existing patterns) |
| `frontend/src/services/api.js` | **NO CHANGES NEEDED** - Already complete |

---

### Final Report

#### 1. Actual Frontend Folder Structure
**PASS** - Inspected via Glob. All files accounted for including context, pages, and services.

#### 2. Existing Dashboard Components
| Component | Status |
|-----------|--------|
| Dashboard content | **PASS** - Exists |
| Authentication-aware | **PASS** - Uses AuthContext |
| Task list/placeholder | **MISSING** - Only shows auth status |
| Task creation form | **MISSING** |
| Edit/Delete buttons | **MISSING** |

#### 3. Existing API Service Capabilities
| Capability | Status |
|------------|--------|
| VITE_API_URL reading | **PASS** |
| Token from localStorage | **PASS** |
| Bearer token attachment | **PASS** |
| Task CRUD functions | **PASS** |
| HTTP error handling | **PASS** |
| JSON parsing | **PASS** |

#### 4. Task API Request/Response Contracts
| Status | Finding |
|--------|---------|
| Required fields | **PASS** - title, authorId |
| Optional fields | **PASS** - All documented |
| Response structure | **PASS** - { message, task/tasks } |
| Error structure | **PASS** - { message } |
| Auth requirements | **PASS** - All require valid JWT |
| Ownership behavior | **PASS** - Verified by code |

#### 5. Authentication Token Handling
**PASS**
- `AuthContext.jsx` manages token in localStorage
- `api.js` reads token via `getStoredToken()`
- All task API calls include `includeAuth=true`
- Token persisted across sessions

#### 6. Missing Frontend Functionality
**MISSING:**
- Task list component
- Task creation form
- Edit task interface
- Delete task functionality
- Data fetching on dashboard load

#### 7. Recommended Implementation Order
1. **Phase 2B** - Fetch and display tasks
2. **Phase 2C** - Create new tasks
3. **Phase 2D** - Edit tasks
4. **Phase 2E** - Delete tasks (with optimistic UI)
5. **Phase 2F** - Integration testing

#### 8. Files for Next Phase Modification
- `frontend/src/pages/DashboardPage.jsx` - Add task UI
- `frontend/src/index.css` - Add task-related styles

---

### Summary

The frontend is in an authentication-only state. The API service is complete and ready. The next phase is to add task CRUD UI to the Dashboard, following the existing patterns for forms (Register/Login), styling, and state management.

---

## Sprint 15 — Phase 2B: Fetch and Display Authenticated User Tasks

### Prompt (Sprint 15 Phase 2B)

# Sprint 15 — Phase 2B
# Fetch and Display Authenticated User Tasks

This implementation adds task fetching and display to the existing Dashboard.

### Files Modified

| File | Changes |
|------|---------|
| `frontend/src/pages/DashboardPage.jsx` | Added `useState` and `useEffect` hooks for task state management; integrated `getAuthenticatedTasks()` API call; added loading/error/empty states; added task list rendering with title, description, status, priority, due date, and creation date; reused existing CSS classes for consistency |
| `frontend/src/index.css` | Added `.dashboard-loading`, `.dashboard-error`, `.dashboard-empty`, `.task-list`, `.task-item`, `.task-header`, `.task-title`, `.task-status`, `.task-description`, `.task-footer`, `.task-priority` (all four variants), and related styles |

### Existing API Function Reused

- `getAuthenticatedTasks()` from `frontend/src/services/api.js` (lines 149-151)

### Actual GET Endpoint

`GET /api/tasks`

**Response:**
```json
{
  "message": "Tasks retrieved successfully",
  "tasks": [
    {
      "id": "64f...",
      "title": "Task title",
      "description": "Task description",
      "status": "todo",
      "priority": "medium",
      "dueDate": "2024-01-15T00:00:00.000Z",
      "authorId": "64f...",
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z"
    }
  ]
}
```

### React State Implementation

| State | Type | Initial Value | Purpose |
|-------|------|---------------|---------|
| `tasks` | `Task[]` | `[]` | Stores fetched tasks |
| `loading` | `boolean` | `false` | Shows loading indicator |
| `error` | `string \| null` | `null` | Displays error message |

### Loading State Behavior

- Displays "Loading tasks..." message centered in the task list section
- Uses `.dashboard-loading` class styling
- Loading state active while `getAuthenticatedTasks()` promise resolves

### Error and Retry Behavior

- Displays error message inside `.task-list` with red-tinted styling
- Includes a "Retry" button that clears error state
- Retry triggers re-fetch via `useEffect` catching `isAuthenticated` change

### Empty State Behavior

- Displays: "No tasks yet. Create your first task to get started."
- Shown when authenticated but `tasks.length === 0`
- Does not appear when loading or error states are active

### Task Fields Displayed

| Field | Display Format |
|-------|----------------|
| Title | Bold, 1.1rem, primary text color |
| Description | Gray text, 0.95rem, word wrapped |
| Status | Labelized (To Do, In Progress, In Review, Done) |
| Priority | Color-coded badge (low=blue, medium=yellow, high=pink, critical=red) |
| Due Date | "Due: " + `toLocaleDateString()` |
| Created Date | "Created: " + `toLocaleDateString()` |

### Production Build Result

**PASS** - Build completed successfully:
```
✓ built in 1.79s
dist/index.html                0.40 kB
dist/assets/index.css          3.16 kB
dist/assets/index.js         273.96 kB
```

### Manual Tests Performed

| Test Case | Expected | Result |
|-----------|----------|--------|
| Build production | Success | **PASS** |
| Dashboard loads with auth | Shows task list | **NOT RUN** |
| Dashboard without auth | Shows auth placeholder | **NOT RUN** |
| API error handling | Shows error + retry | **NOT RUN** |

**NOT RUN:** Manual browser testing required:
- A. Log in with valid user who has tasks
- B. Log in with different user (ownership isolation)
- C. Log in with user who has no tasks
- D. Stop backend → error state
- E. Restart backend → tasks load
- F. Verify Network tab: GET /api/tasks returns 200

---

## Sprint 15 — Phase 2C: Create Task Functionality

### Prompt (Sprint 15 Phase 2C)

# Sprint 15 — Phase 2C
# Create Task Functionality

This implementation adds task creation form to the Dashboard and persists tasks through MongoDB via the backend API.

### Files Modified

| File | Changes |
|------|---------|
| `frontend/src/pages/DashboardPage.jsx` | Added `createTask()` import; added form state (`showCreateForm`, `isCreating`, `createError`, `newTask`); added form handlers (`handleCreateTask`, `handleCancelCreate`, `toggleCreateForm`, `handleInputChange`, `validateForm`); added "Add Task" button in task list header; added inline task creation form with all required fields; optimistic state update on successful creation |
| `frontend/src/index.css` | Added `.task-create-form`, `.form-row`, `.form-group textarea`, `.form-group select`, `.form-group input[type="date"]`, `.form-actions`, `.form-error`, `.dashboard-header-between` styles |

### API Function Reused

- `createTask(taskData)` from `frontend/src/services/api.js` (lines 145-147)

### Form Fields Implemented

| Field | Type | Required | Validation |
|-------|------|----------|------------|
| title | text | Yes | Max 200 chars, trimmed |
| description | textarea | No | Max 2000 chars, trimmed |
| status | select | No | enum: todo, in-progress, review, done |
| priority | select | No | enum: low, medium, high, critical |
| dueDate | date | No | Cannot be in the past |

### POST Endpoint

`POST /api/tasks`

**Request Body:**
```json
{
  "title": "Task title",
  "description": "Task description",
  "status": "todo",
  "priority": "medium",
  "dueDate": "2024-01-15T00:00:00.000Z"
}
```

**Note:** No `authorId` sent from frontend. Backend derives it from JWT.

**Response (201):**
```json
{
  "message": "Task created successfully",
  "task": {
    "id": "64f...",
    "title": "Task title",
    "description": "Task description",
    "status": "todo",
    "priority": "medium",
    "dueDate": "2024-01-15T00:00:00.000Z",
    "authorId": "64f...",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### React State Implementation

| State | Type | Initial Value | Purpose |
|-------|------|---------------|---------|
| `tasks` | `Task[]` | `[]` | Stores fetched tasks |
| `loading` | `boolean` | `false` | Shows loading indicator |
| `error` | `string \| null` | `null` | Displays error message |
| `isCreating` | `boolean` | `false` | Shows "Creating..." during submission |
| `createError` | `string \| null` | `null` | Displays form validation errors |
| `showCreateForm` | `boolean` | `false` | Toggles form visibility |
| `newTask` | `object` | `{title, description, status, priority, dueDate}` | Form field values |

### Optimistic State Update

When a task is successfully created:
1. Form submits via `handleCreateTask()`
2. If validation passes, `createTask()` API is called
3. On success: new task is prepended to `tasks` state array using `setTasks((prev) => [data.task, ...prev])`
4. Form resets and closes
5. No page reload required - task appears immediately

### Form UI Behavior

- "Add Task" button in header reveals expand/collapse form
- Required field indicator (*) on title
- Cancel button clears form and closes it
- Error messages displayed below form submit button
- Loading state disables form during submission

### Security Requirements Met

✅ **No authorId sent from frontend** - The `createTask()` call only sends title, description, status, priority, and dueDate. The backend derives authorId from the JWT token.

✅ **JWT authentication required** - The `createTask()` function uses `includeAuth=true`, which attaches the Bearer token from localStorage.

### Production Build Result

**PASS** - Build completed successfully:
```
✓ built in 1.69s
dist/index.html                0.40 kB
dist/assets/index.css          4.28 kB
dist/assets/index-FjRZ1DcO.js  276.99 kB (gzip: 87.11 kB)
```

### Manual Tests to Perform

- A. Log in and click "Add Task" - form appears
- B. Submit empty form - validation error on title
- C. Submit valid task - task appears in list without reload
- D. Log in as different user - sees only their tasks
- E. Create task with past due date - validation error
- F. Verify Network tab: POST /api/tasks returns 201

### What Was NOT Implemented

**Per Phase 2C requirements, these were explicitly NOT implemented:**
- Edit/Delete functionality (Phase 2D/E)
- Stripe/payment integration
- Project/Assignee assignment (would require additional UI)

---

## Sprint 15 — Phase 2D: Edit Tasks Using PUT

*To be implemented*

## Sprint 15 — Phase 2E: Optimistic Delete with State Filtering

*To be implemented*

## Sprint 15 — Phase 2F: Frontend-backend Integration Testing

*To be implemented*