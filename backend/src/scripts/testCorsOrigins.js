/**
 * CORS Origin Allowlist Test Suite
 *
 * Verifies the origin parser in src/config/cors.js without starting the
 * server or touching the network. Covers:
 *   1. Canonical production origin allowed
 *   2. Preview origin allowed
 *   3. Localhost allowed
 *   4. Unrelated origin rejected
 *   5. null origin rejected
 *   6. CLIENT_ORIGINS parsing: whitespace, trailing slashes, dedupe, empty entries
 *   7. Legacy CLIENT_ORIGIN compatibility
 *   8. Baseline fallback when no env vars set
 *   9. Wildcard / *.vercel.app style entries are inert (exact match only)
 *
 * Run: node src/scripts/testCorsOrigins.js
 */

const {
  HARDCODED_BASELINE_ORIGINS,
  normalizeOrigin,
  getAllowedOrigins,
  isOriginAllowed,
  buildCorsOptions,
} = require('../config/cors');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed++;
    console.error(`FAIL: ${name}`);
    console.error(`      ${err.message}`);
  }
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

const CANONICAL = 'https://sprint-14-task-matrix-ten.vercel.app';
const PREVIEW = 'https://sprint-14-task-matrix-haoiw82cb-raushan5.vercel.app';
const LOCALHOST = 'http://localhost:5173';
const UNRELATED = 'https://evil.example.com';

// Save & restore env between tests
const savedEnv = {};
function withEnv(vars, fn) {
  const keys = Object.keys(vars);
  const prior = keys.map((k) => process.env[k]);
  for (const k of keys) {
    if (vars[k] === undefined) {
      delete process.env[k];
    } else {
      process.env[k] = vars[k];
    }
  }
  try {
    fn();
  } finally {
    for (let i = 0; i < keys.length; i++) {
      if (prior[i] === undefined) {
        delete process.env[keys[i]];
      } else {
        process.env[keys[i]] = prior[i];
      }
    }
  }
}

// ---------------------------------------------------------------------------
// normalizeOrigin
// ---------------------------------------------------------------------------
test('normalizeOrigin: trims whitespace', () => {
  assertEqual(normalizeOrigin('  https://a.com  '), 'https://a.com', 'trim');
});

test('normalizeOrigin: strips trailing slashes', () => {
  assertEqual(normalizeOrigin('https://a.com/'), 'https://a.com', 'one slash');
  assertEqual(normalizeOrigin('https://a.com//'), 'https://a.com', 'two slashes');
});

test('normalizeOrigin: returns null for empty and null literal', () => {
  assertEqual(normalizeOrigin(''), null, 'empty');
  assertEqual(normalizeOrigin('   '), null, 'whitespace');
  assertEqual(normalizeOrigin('null'), null, 'null literal');
  assertEqual(normalizeOrigin('NULL'), null, 'NULL literal');
  assertEqual(normalizeOrigin(undefined), null, 'undefined');
  assertEqual(normalizeOrigin(123), null, 'number');
});

// ---------------------------------------------------------------------------
// Test 1-3: required origins allowed (baseline, no env vars)
// ---------------------------------------------------------------------------
test('Test 1: canonical production origin is allowed', () => {
  withEnv({ CLIENT_ORIGINS: undefined, CLIENT_ORIGIN: undefined }, () => {
    assertEqual(isOriginAllowed(CANONICAL), true, 'canonical allowed');
  });
});

test('Test 2: preview origin is allowed', () => {
  withEnv({ CLIENT_ORIGINS: undefined, CLIENT_ORIGIN: undefined }, () => {
    assertEqual(isOriginAllowed(PREVIEW), true, 'preview allowed');
  });
});

test('Test 3: localhost is allowed', () => {
  withEnv({ CLIENT_ORIGINS: undefined, CLIENT_ORIGIN: undefined }, () => {
    assertEqual(isOriginAllowed(LOCALHOST), true, 'localhost allowed');
  });
});

// ---------------------------------------------------------------------------
// Test 4-5: rejection paths
// ---------------------------------------------------------------------------
test('Test 4: unrelated origin is rejected', () => {
  withEnv({ CLIENT_ORIGINS: undefined, CLIENT_ORIGIN: undefined }, () => {
    assertEqual(isOriginAllowed(UNRELATED), false, 'unrelated rejected');
  });
});

test('Test 5: null origin is rejected', () => {
  withEnv({ CLIENT_ORIGINS: undefined, CLIENT_ORIGIN: undefined }, () => {
    assertEqual(isOriginAllowed('null'), false, 'null literal rejected');
    assertEqual(isOriginAllowed('Null'), false, 'case variant rejected');
  });
});

test('No Origin header is permitted (non-browser clients)', () => {
  withEnv({ CLIENT_ORIGINS: undefined, CLIENT_ORIGIN: undefined }, () => {
    assertEqual(isOriginAllowed(undefined), true, 'missing origin allowed');
    assertEqual(isOriginAllowed(''), true, 'empty origin allowed');
  });
});

// ---------------------------------------------------------------------------
// CLIENT_ORIGINS parsing
// ---------------------------------------------------------------------------
test('CLIENT_ORIGINS: comma-separated parsing with whitespace and slashes', () => {
  withEnv({ CLIENT_ORIGINS: ' https://a.com , https://b.com/ , , https://c.com// ' }, () => {
    const list = getAllowedOrigins();
    for (const o of ['https://a.com', 'https://b.com', 'https://c.com']) {
      if (!list.includes(o)) {
        throw new Error(`missing ${o} in ${JSON.stringify(list)}`);
      }
    }
    if (list.includes('https://b.com/')) {
      throw new Error(`trailing slash not stripped: ${JSON.stringify(list)}`);
    }
  });
});

test('CLIENT_ORIGINS: duplicates removed, baseline always present', () => {
  withEnv({ CLIENT_ORIGINS: `${CANONICAL}, ${LOCALHOST}` }, () => {
    const list = getAllowedOrigins();
    const count = list.filter((o) => o === CANONICAL).length;
    assertEqual(count, 1, 'dedupe');
    for (const base of HARDCODED_BASELINE_ORIGINS) {
      if (!list.includes(base)) {
        throw new Error(`baseline origin missing: ${base}`);
      }
    }
  });
});

test('CLIENT_ORIGINS: entries beyond baseline are allowed', () => {
  withEnv({ CLIENT_ORIGINS: 'https://staging.example.com' }, () => {
    assertEqual(isOriginAllowed('https://staging.example.com'), true, 'staging allowed');
    assertEqual(isOriginAllowed(UNRELATED), false, 'unrelated still rejected');
  });
});

test('CLIENT_ORIGINS: wildcard entries are inert (exact match only)', () => {
  withEnv({ CLIENT_ORIGINS: 'https://*.vercel.app, *' }, () => {
    // The literal strings are normalized and stored, but pattern matching
    // never happens, so subdomains do NOT match.
    assertEqual(isOriginAllowed('https://sub.vercel.app'), false, 'subdomain not matched');
    assertEqual(isOriginAllowed('https://anything.com'), false, 'wildcard origin string not matched');
  });
});

test('CLIENT_ORIGINS: whitespace-only value falls back to baseline', () => {
  withEnv({ CLIENT_ORIGINS: '   ' }, () => {
    const list = getAllowedOrigins();
    assertEqual(list.length, HARDCODED_BASELINE_ORIGINS.length, 'baseline only');
  });
});

// ---------------------------------------------------------------------------
// Legacy CLIENT_ORIGIN
// ---------------------------------------------------------------------------
test('Legacy CLIENT_ORIGIN is honored', () => {
  withEnv({ CLIENT_ORIGINS: undefined, CLIENT_ORIGIN: 'https://legacy.example.com' }, () => {
    assertEqual(isOriginAllowed('https://legacy.example.com'), true, 'legacy allowed');
    assertEqual(isOriginAllowed(UNRELATED), false, 'unrelated rejected');
  });
});

test('CLIENT_ORIGINS takes priority alongside CLIENT_ORIGIN', () => {
  withEnv(
    { CLIENT_ORIGINS: 'https://new.example.com', CLIENT_ORIGIN: 'https://legacy.example.com' },
    () => {
      assertEqual(isOriginAllowed('https://new.example.com'), true, 'new allowed');
      assertEqual(isOriginAllowed('https://legacy.example.com'), true, 'legacy allowed');
    }
  );
});

// ---------------------------------------------------------------------------
// cors() options wiring
// ---------------------------------------------------------------------------
test('buildCorsOptions: rejects disallowed origin via callback', () => {
  const options = buildCorsOptions();
  withEnv({ CLIENT_ORIGINS: undefined, CLIENT_ORIGIN: undefined }, () => {
    options.origin(UNRELATED, (err, allow) => {
      assertEqual(Boolean(err), true, 'error set');
      assertEqual(allow, undefined, 'not allowed');
    });
    options.origin(CANONICAL, (err, allow) => {
      assertEqual(err, null, 'no error');
      assertEqual(allow, true, 'allowed');
    });
  });
});

test('buildCorsOptions: preserves methods and headers', () => {
  const options = buildCorsOptions();
  const methods = JSON.stringify(options.methods);
  const headers = JSON.stringify(options.allowedHeaders);
  if (!methods.includes('OPTIONS') || !methods.includes('POST') || !methods.includes('PUT') || !methods.includes('DELETE')) {
    throw new Error(`methods incomplete: ${methods}`);
  }
  if (!headers.includes('Content-Type') || !headers.includes('Authorization')) {
    throw new Error(`headers incomplete: ${headers}`);
  }
});

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------
console.log('\nTEST SUMMARY: ' + passed + '/' + (passed + failed) + ' PASSED (' + failed + ' FAILED)');
process.exit(failed > 0 ? 1 : 0);