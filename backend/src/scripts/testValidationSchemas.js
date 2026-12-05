/**
 * Validation Schemas & Middleware Test Suite (Sprint 16 — Phase 1B)
 *
 * Tests Zod validation schemas for auth and task payloads,
 * as well as the reusable validate middleware behavior.
 *
 * Does NOT connect to MongoDB or modify database data.
 * Usage: node src/scripts/testValidationSchemas.js
 */

const assert = require('node:assert/strict');
const { registerSchema, loginSchema } = require('../schemas/authSchema');
const { createTaskSchema, updateTaskSchema } = require('../schemas/taskSchema');
const validate = require('../middleware/validate');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function runTest(testName, fn) {
  totalTests++;
  try {
    fn();
    console.log(`[PASS] ${testName}`);
    passedTests++;
  } catch (err) {
    console.error(`[FAIL] ${testName}: ${err.message}`);
    failedTests++;
  }
}

console.log('========================================================');
console.log('Sprint 16 — Phase 1B: Zod Validation Foundation Tests');
console.log('========================================================\n');

// -----------------------------------------------------------------------------
// 1. AUTH REGISTRATION SCHEMA TESTS
// -----------------------------------------------------------------------------
console.log('--- 1. Auth Registration Schema ---');

runTest('Valid registration payload succeeds and trims input', () => {
  const result = registerSchema.safeParse({
    name: '  Jane Doe  ',
    email: '  Jane.Doe@Example.COM  ',
    password: 'SecurePassword123!',
  });
  assert.equal(result.success, true);
  assert.equal(result.data.name, 'Jane Doe');
  assert.equal(result.data.email, 'jane.doe@example.com');
  assert.equal(result.data.password, 'SecurePassword123!');
});

runTest('Missing registration fields rejected', () => {
  const missingName = registerSchema.safeParse({
    email: 'test@example.com',
    password: 'Password123!',
  });
  assert.equal(missingName.success, false);

  const missingEmail = registerSchema.safeParse({
    name: 'Jane Doe',
    password: 'Password123!',
  });
  assert.equal(missingEmail.success, false);

  const missingPassword = registerSchema.safeParse({
    name: 'Jane Doe',
    email: 'test@example.com',
  });
  assert.equal(missingPassword.success, false);
});

runTest('Name shorter than 2 characters rejected', () => {
  const result = registerSchema.safeParse({
    name: 'J',
    email: 'test@example.com',
    password: 'Password123!',
  });
  assert.equal(result.success, false);
});

runTest('Invalid email format rejected', () => {
  const invalidEmails = ['plainaddress', 'missing@domain', '@missinguser.com', 'user@.com'];
  for (const email of invalidEmails) {
    const result = registerSchema.safeParse({
      name: 'Jane Doe',
      email,
      password: 'Password123!',
    });
    assert.equal(result.success, false, `Expected ${email} to be rejected`);
  }
});

runTest('Too-short password (< 8 chars) rejected', () => {
  const result = registerSchema.safeParse({
    name: 'Jane Doe',
    email: 'test@example.com',
    password: 'short',
  });
  assert.equal(result.success, false);
});

runTest('Unexpected property in registration payload rejected (.strict())', () => {
  const result = registerSchema.safeParse({
    name: 'Jane Doe',
    email: 'test@example.com',
    password: 'Password123!',
    role: 'admin', // unexpected property
  });
  assert.equal(result.success, false);
});

// -----------------------------------------------------------------------------
// 2. AUTH LOGIN SCHEMA TESTS
// -----------------------------------------------------------------------------
console.log('\n--- 2. Auth Login Schema ---');

runTest('Valid login payload succeeds and normalizes email', () => {
  const result = loginSchema.safeParse({
    email: '  User@Example.COM  ',
    password: 'Password123!',
  });
  assert.equal(result.success, true);
  assert.equal(result.data.email, 'user@example.com');
  assert.equal(result.data.password, 'Password123!');
});

runTest('Missing email or password in login rejected', () => {
  const missingEmail = loginSchema.safeParse({ password: 'Password123!' });
  assert.equal(missingEmail.success, false);

  const missingPassword = loginSchema.safeParse({ email: 'user@example.com' });
  assert.equal(missingPassword.success, false);
});

runTest('Empty password in login rejected', () => {
  const result = loginSchema.safeParse({
    email: 'user@example.com',
    password: '',
  });
  assert.equal(result.success, false);
});

// -----------------------------------------------------------------------------
// 3. TASK CREATION SCHEMA TESTS
// -----------------------------------------------------------------------------
console.log('\n--- 3. Task Creation Schema ---');

runTest('Valid minimal task creation payload succeeds with defaults', () => {
  const result = createTaskSchema.safeParse({
    title: 'New Feature Task',
  });
  assert.equal(result.success, true);
  assert.equal(result.data.title, 'New Feature Task');
  assert.equal(result.data.description, '');
  assert.equal(result.data.status, 'todo');
  assert.equal(result.data.priority, 'medium');
  assert.equal(result.data.projectId, null);
  assert.equal(result.data.assigneeId, null);
  assert.equal(result.data.dueDate, null);
  assert.equal(result.data.position, 0);
});

runTest('Valid full task creation payload with valid ObjectIds succeeds', () => {
  const validProjectId = '507f1f77bcf86cd799439011';
  const validAssigneeId = '507f191e810c19729de860ea';
  const result = createTaskSchema.safeParse({
    title: 'Complete Sprint 16 Task',
    description: 'Implement Zod validation foundation',
    status: 'in-progress',
    priority: 'high',
    projectId: validProjectId,
    assigneeId: validAssigneeId,
    dueDate: '2026-12-31T23:59:59.000Z',
    position: 2,
  });
  assert.equal(result.success, true);
  assert.equal(result.data.projectId, validProjectId);
  assert.equal(result.data.assigneeId, validAssigneeId);
  assert.equal(result.data.status, 'in-progress');
  assert.equal(result.data.priority, 'high');
  assert.ok(result.data.dueDate instanceof Date);
});

runTest('Missing or empty task title rejected', () => {
  const missingTitle = createTaskSchema.safeParse({});
  assert.equal(missingTitle.success, false);

  const emptyTitle = createTaskSchema.safeParse({ title: '   ' });
  assert.equal(emptyTitle.success, false);
});

runTest('Invalid task status rejected', () => {
  const result = createTaskSchema.safeParse({
    title: 'Task Title',
    status: 'archived', // not in TASK_STATUS_VALUES
  });
  assert.equal(result.success, false);
});

runTest('Invalid task priority rejected', () => {
  const result = createTaskSchema.safeParse({
    title: 'Task Title',
    priority: 'urgent', // not in TASK_PRIORITY_VALUES
  });
  assert.equal(result.success, false);
});

runTest('Malformed MongoDB ObjectId in projectId rejected', () => {
  const malformedIds = ['invalid-id', '12345', '507f1f77bcf86cd79943901z', '507f1f77bcf86cd79943901'];
  for (const id of malformedIds) {
    const result = createTaskSchema.safeParse({
      title: 'Task Title',
      projectId: id,
    });
    assert.equal(result.success, false, `Expected projectId "${id}" to be rejected`);
  }
});

runTest('Malformed MongoDB ObjectId in assigneeId rejected', () => {
  const result = createTaskSchema.safeParse({
    title: 'Task Title',
    assigneeId: 'not-a-valid-object-id',
  });
  assert.equal(result.success, false);
});

runTest('Invalid date string rejected', () => {
  const result = createTaskSchema.safeParse({
    title: 'Task Title',
    dueDate: 'not-a-date',
  });
  assert.equal(result.success, false);
});

runTest('Negative position value rejected', () => {
  const result = createTaskSchema.safeParse({
    title: 'Task Title',
    position: -1,
  });
  assert.equal(result.success, false);
});

runTest('Client attempting to inject authorId or userId rejected (.strict())', () => {
  const result = createTaskSchema.safeParse({
    title: 'Task Title',
    authorId: '507f1f77bcf86cd799439011', // ownership must be server-controlled
  });
  assert.equal(result.success, false);
});

// -----------------------------------------------------------------------------
// 4. TASK UPDATE SCHEMA TESTS
// -----------------------------------------------------------------------------
console.log('\n--- 4. Task Update Schema ---');

runTest('Valid partial task update succeeds', () => {
  const result = updateTaskSchema.safeParse({
    status: 'done',
    priority: 'critical',
  });
  assert.equal(result.success, true);
  assert.equal(result.data.status, 'done');
  assert.equal(result.data.priority, 'critical');
  assert.equal(result.data.title, undefined); // Unmodified fields omitted
});

runTest('Empty title in task update rejected', () => {
  const result = updateTaskSchema.safeParse({
    title: '   ',
  });
  assert.equal(result.success, false);
});

runTest('Task update with null projectId resets field safely', () => {
  const result = updateTaskSchema.safeParse({
    projectId: null,
  });
  assert.equal(result.success, true);
  assert.equal(result.data.projectId, null);
});

runTest('Task update with empty string projectId normalizes to null', () => {
  const result = updateTaskSchema.safeParse({
    projectId: '',
  });
  assert.equal(result.success, true);
  assert.equal(result.data.projectId, null);
});

runTest('Task update with malformed projectId rejected', () => {
  const result = updateTaskSchema.safeParse({
    projectId: 'not-a-hex-id',
  });
  assert.equal(result.success, false);
});

runTest('Task update attempting to overwrite authorId rejected (.strict())', () => {
  const result = updateTaskSchema.safeParse({
    title: 'Updated title',
    authorId: '507f1f77bcf86cd799439011',
  });
  assert.equal(result.success, false);
});

// -----------------------------------------------------------------------------
// 5. VALIDATION MIDDLEWARE BEHAVIOR TESTS
// -----------------------------------------------------------------------------
console.log('\n--- 5. Reusable Validation Middleware ---');

runTest('validate middleware calls next() and sanitizes req.body for valid payload', () => {
  let nextCalled = false;
  let statusCalled = null;
  let jsonCalled = null;

  const mockReq = {
    body: {
      name: '  John Smith  ',
      email: '  JOHN@EXAMPLE.COM  ',
      password: 'Password1234!',
    },
  };

  const mockRes = {
    status(code) {
      statusCalled = code;
      return this;
    },
    json(data) {
      jsonCalled = data;
      return this;
    },
  };

  const middleware = validate(registerSchema);
  middleware(mockReq, mockRes, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(statusCalled, null);
  assert.equal(jsonCalled, null);
  assert.equal(mockReq.body.name, 'John Smith');
  assert.equal(mockReq.body.email, 'john@example.com');
});

runTest('validate middleware returns HTTP 400 and structured JSON for invalid payload', () => {
  let nextCalled = false;
  let responseStatusCode = null;
  let responseBody = null;

  const mockReq = {
    body: {
      name: 'J', // too short
      email: 'not-an-email',
      password: '123', // too short
    },
  };

  const mockRes = {
    status(code) {
      responseStatusCode = code;
      return this;
    },
    json(data) {
      responseBody = data;
      return this;
    },
  };

  const middleware = validate(registerSchema);
  middleware(mockReq, mockRes, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(responseStatusCode, 400);
  assert.ok(responseBody !== null);
  assert.equal(responseBody.success, false);
  assert.equal(typeof responseBody.message, 'string');
  assert.ok(Array.isArray(responseBody.errors));
  assert.ok(responseBody.errors.length > 0);
  assert.ok(responseBody.errors.some((e) => e.field === 'name'));
  assert.ok(responseBody.errors.some((e) => e.field === 'email'));
  assert.ok(responseBody.errors.some((e) => e.field === 'password'));
});

// -----------------------------------------------------------------------------
// SUMMARY
// -----------------------------------------------------------------------------
console.log('\n========================================================');
console.log(`TEST SUMMARY: ${passedTests}/${totalTests} PASSED (${failedTests} FAILED)`);
console.log('========================================================');

if (failedTests > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
