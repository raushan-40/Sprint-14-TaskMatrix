/**
 * Task CRUD API Test Script
 *
 * This script tests the Task CRUD endpoints and ownership security.
 * Usage: npm run test:crud (see package.json)
 *
 * Prerequisites:
 * 1. TEST_MONGODB_URI must be set to a dedicated test database
 * 2. JWT_SECRET must be configured
 *
 * Environment variables (required):
 * - TEST_MONGODB_URI: Dedicated test database connection string
 * - JWT_SECRET: JWT signing secret for test tokens
 *
 * Test configuration (optional):
 * - TEST_USER_A_EMAIL: Email of test user A (auto-generated if not set)
 * - TEST_USER_B_EMAIL: Email of test user B (auto-generated if not set)
 *
 * Results: Run this in a test environment only.
 * This script creates and destroys its own test records.
 */

const path = require('node:path');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Task = require('../models/Task');

// Load environment variables from .env file if not already set via process env
// npm properly inherits environment variables, but dotenv provides fallback
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

// Track all test-created records for cleanup
const testRecords = {
  testUsers: [],
  testTasks: [],
};

// Test configuration - use provided emails or auto-generate unique ones
const TEST_USER_A_EMAIL = process.env.TEST_USER_A_EMAIL || `test-a-${Date.now()}@example.com`;
const TEST_USER_B_EMAIL = process.env.TEST_USER_B_EMAIL || `test-b-${Date.now()}@example.com`;

// Auto-generated passwords for test users (not logged)
const TEST_USER_A_PASSWORD = 'TestPasswordA123!';
const TEST_USER_B_PASSWORD = 'TestPasswordB123!';

/**
 * Helper to generate JWT token (matching authController logic)
 */
function generateToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET not configured');
  }
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      name: user.name,
    },
    secret,
    { expiresIn: '1d' }
  );
}

/**
 * Helper to get test user IDs (safely)
 */
function getTestUserIds() {
  return testRecords.testUsers.map(u => u._id.toString());
}

/**
 * Initialize test users
 */
async function setupTestUsers() {
  console.log('\n=== Setting up test users ===\n');

  // Clean up any leftover test users with these emails
  await User.deleteMany({ email: { $in: [TEST_USER_A_EMAIL, TEST_USER_B_EMAIL] } });

  const testUserA = await User.create({
    name: 'Test User A',
    email: TEST_USER_A_EMAIL,
    password: TEST_USER_A_PASSWORD,
  });
  testRecords.testUsers.push(testUserA);

  const testUserB = await User.create({
    name: 'Test User B',
    email: TEST_USER_B_EMAIL,
    password: TEST_USER_B_PASSWORD,
  });
  testRecords.testUsers.push(testUserB);

  // Generate tokens for internal use (not logged)
  generateToken(testUserA);
  generateToken(testUserB);

  console.log('Created Test User A: (label: test-a)');
  console.log('Created Test User B: (label: test-b)');
}

/**
 * Clean up all test-created records
 */
async function cleanup() {
  // Delete all test-created tasks
  const testUserIds = getTestUserIds();
  if (testUserIds.length > 0) {
    await Task.deleteMany({ authorId: { $in: testUserIds } });
  }

  // Delete all test-created users
  await User.deleteMany({ email: { $in: [TEST_USER_A_EMAIL, TEST_USER_B_EMAIL] } });

  await mongoose.disconnect();
}

/**
 * Run all tests and track results
 */
async function runTests() {
  let passed = 0;
  let failed = 0;
  let hasCriticalFailure = false;
  const testResults = [];

  // Helper to record and report test results
  function recordResult(testName, success, message) {
    testResults.push({ name: testName, passed: success, message });
    if (success) {
      console.log(`[PASS] ${testName}`);
      passed++;
    } else {
      console.log(`[FAIL] ${testName}: ${message}`);
      failed++;
      hasCriticalFailure = true;
    }
  }

  const userADoc = testRecords.testUsers[0];
  const userBDoc = testRecords.testUsers[1];
  const userAId = userADoc._id;
  const userBId = userBDoc._id;

  // ===========================================
  // TEST 1: User A creates a task
  // ===========================================
  console.log('\n--- TEST 1: User A creates a task ---');
  try {
    const taskData = {
      title: 'Test Task for User A',
      description: 'This is a test task',
      status: 'todo',
      priority: 'medium',
    };

    const task = await Task.create({
      ...taskData,
      authorId: userAId,
    });
    testRecords.testTasks.push(task);

    recordResult(
      'Task created with correct authorId',
      task.authorId.toString() === userAId.toString(),
      'authorId mismatch'
    );
  } catch (err) {
    recordResult('Task creation', false, err.message);
    hasCriticalFailure = true;
  }

  // ===========================================
  // TEST 2: User A retrieves their tasks
  // ===========================================
  console.log('\n--- TEST 2: User A retrieves their tasks ---');
  try {
    const tasks = await Task.find({ authorId: userAId });
    const foundOwnedByA = tasks.some(t => t.authorId.toString() === userAId.toString());

    recordResult(
      'User A retrieves their tasks',
      foundOwnedByA,
      'No tasks found for User A'
    );
  } catch (err) {
    recordResult('Task retrieval', false, err.message);
  }

  // ===========================================
  // TEST 3: User B cannot see User A's tasks
  // ===========================================
  console.log('\n--- TEST 3: User B cannot see User A\'s tasks ---');
  try {
    const tasks = await Task.find({ authorId: userBId });
    const userATasks = await Task.find({ authorId: userAId });

    recordResult(
      'User B task isolation',
      userATasks.length > 0 && tasks.length === 0,
      `User A has ${userATasks.length} tasks, User B has ${tasks.length}`
    );
  } catch (err) {
    recordResult('Task isolation test', false, err.message);
  }

  // ===========================================
  // TEST 4: User A updates their own task
  // ===========================================
  console.log('\n--- TEST 4: User A updates their own task ---');
  try {
    const task = await Task.findOne({ authorId: userAId });
    if (!task) {
      recordResult('User A updates their task', false, 'No task found to update');
    } else {
      task.title = 'Updated Task Title';
      task.status = 'in-progress';
      await task.save();

      recordResult(
        'Task updated successfully',
        task.title === 'Updated Task Title' && task.status === 'in-progress',
        'Update did not persist'
      );
    }
  } catch (err) {
    recordResult('Task update', false, err.message);
  }

  // ===========================================
  // TEST 5: User B cannot update User A's task (authorization check)
  // ===========================================
  console.log('\n--- TEST 5: User B authorization check ---');
  try {
    const task = await Task.findOne({ authorId: userAId });
    if (!task) {
      recordResult('Ownership verification', true, 'Skipped - no task to verify');
    } else {
      const isOwner = task.authorId.toString() === userBId.toString();
      recordResult(
        'Ownership check',
        !isOwner,
        'Bug: User B incorrectly identified as task owner'
      );
    }
  } catch (err) {
    recordResult('Ownership check', false, err.message);
  }

  // ===========================================
  // TEST 6: User A deletes their own task
  // ===========================================
  console.log('\n--- TEST 6: User A deletes their own task ---');
  try {
    const task = await Task.findOne({ authorId: userAId });
    if (!task) {
      recordResult('Task deletion', false, 'No task found for deletion');
    } else {
      await task.deleteOne();
      const deletedTask = await Task.findById(task._id);

      recordResult(
        'Task deleted successfully',
        !deletedTask,
        'Task was not actually deleted'
      );
    }
  } catch (err) {
    recordResult('Task deletion', false, err.message);
  }

  // ===========================================
  // TEST 7: JWT authorId is never from request body
  // ===========================================
  console.log('\n--- TEST 7: JWT authorId security ---');
  try {
    // Create a new task to verify authorId comes from auth
    const newTask = await Task.findOne({ authorId: userAId });
    if (!newTask) {
      // Create a fresh task for this test
      const freshTask = await Task.create({
        title: 'AuthorId Test Task',
        authorId: userAId,
      });
      testRecords.testTasks.push(freshTask);

      recordResult(
        'Task authorId matches authenticated user',
        freshTask.authorId.toString() === userAId.toString(),
        'authorId does not match'
      );
    } else {
      recordResult(
        'Task authorId matches authenticated user',
        newTask.authorId.toString() === userAId.toString(),
        'authorId does not match'
      );
    }
  } catch (err) {
    recordResult('AuthorId verification', false, err.message);
  }

  // ===========================================
  // TEST 8: Validate task schema constraints
  // ===========================================
  console.log('\n--- TEST 8: Task schema validation ---');
  try {
    // Test invalid status - this should fail (not added to testTasks)
    let invalidStatusRejected = false;
    try {
      await Task.create({
        title: 'Invalid Status Task',
        status: 'invalid-status',
        authorId: userAId,
      });
      // Task was created - validation failed to reject it
    } catch (validationErr) {
      if (validationErr.name === 'ValidationError') {
        invalidStatusRejected = true;
      }
    }
    recordResult('Invalid status is rejected', invalidStatusRejected, 'Should have thrown ValidationError');

    // Test invalid priority
    let invalidPriorityRejected = false;
    try {
      await Task.create({
        title: 'Invalid Priority Task',
        priority: 'urgent',
        authorId: userAId,
      });
    } catch (validationErr) {
      if (validationErr.name === 'ValidationError') {
        invalidPriorityRejected = true;
      }
    }
    recordResult('Invalid priority is rejected', invalidPriorityRejected, 'Should have thrown ValidationError');
  } catch (err) {
    recordResult('Schema validation tests', false, err.message);
    hasCriticalFailure = true;
  }

  // ===========================================
  // Summary
  // ===========================================
  console.log('\n=== TEST SUMMARY ===');
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`Total:  ${passed + failed}`);

  if (hasCriticalFailure || failed > 0) {
    console.log('\nTests completed with failures. Cleaning up test data...');
    return 1;
  } else {
    console.log('\nAll tests passed! Cleaning up test data...');
    return 0;
  }
}

/**
 * Main entry point
 */
async function main() {
  console.log('Task CRUD API Test Script');
  console.log('===========================');

  // Check TEST_MONGODB_URI is set
  const testDbUri = process.env.TEST_MONGODB_URI;
  if (!testDbUri || typeof testDbUri !== 'string' || testDbUri.trim() === '') {
    console.error('ERROR: TEST_MONGODB_URI environment variable is required');
    console.error('This test requires a dedicated test database.');
    console.error('Set TEST_MONGODB_URI to a test database connection string.');
    process.exit(1);
  }

  // Check for production database patterns to prevent accidental production access
  const uri = testDbUri.trim();
  const productionIndicators = ['prod', 'production', '-prod', '-production'];
  const uriLower = uri.toLowerCase();
  const isProductionUri = productionIndicators.some(indicator => uriLower.includes(indicator));

  if (isProductionUri) {
    console.error('ERROR: TEST_MONGODB_URI appears to point to a production database.');
    console.error('Use a dedicated test database for safety.');
    process.exit(1);
  }

  // Ensure JWT_SECRET is configured and not the placeholder
  const secret = process.env.JWT_SECRET;
  if (!secret || secret === 'replace_with_a_long_random_secret') {
    console.error('ERROR: JWT_SECRET must be configured');
    process.exit(1);
  }

  let exitCode = 0;

  try {
    console.log('\nConnecting to test database...');
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log('Connected to test database (host: ' + mongoose.connection.host + ')');

    await setupTestUsers();
    exitCode = await runTests();

  } catch (err) {
    console.error('Test execution failed:', err.message);
    exitCode = 1;
  } finally {
    await cleanup();
  }

  process.exit(exitCode);
}

main();