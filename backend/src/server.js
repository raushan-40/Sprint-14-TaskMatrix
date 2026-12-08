const path = require('node:path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { buildCorsOptions } = require('./config/cors');
const authRoutes = require('./routes/authRoutes');
const taskRoutes = require('./routes/taskRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const aiRoutes = require('./routes/aiRoutes');

// Zod validation error detector
const { ZodError } = require('zod');

const app = express();
const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';

// ============================================================
// SECURITY MIDDLEWARE (dependency-free)
// ============================================================

// Simple in-memory rate limiter (per IP, production only)
if (isProduction) {
  const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
  const MAX_REQUESTS = 300;
  const requestCounts = new Map();

  // Periodically purge stale entries to bound memory
  const sweepInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of requestCounts) {
      if (now - entry.start >= WINDOW_MS) {
        requestCounts.delete(key);
      }
    }
  }, WINDOW_MS);
  sweepInterval.unref(); // Do not keep the process alive for the sweep timer

  app.use('/api/', (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    let entry = requestCounts.get(key);

    if (!entry || now - entry.start >= WINDOW_MS) {
      entry = { start: now, count: 0 };
      requestCounts.set(key, entry);
    }

    entry.count += 1;

    if (entry.count > MAX_REQUESTS) {
      return res.status(429).json({
        success: false,
        message: 'Too many requests from this IP, please try again later.',
      });
    }

    next();
  });
}

// Input sanitization to prevent NoSQL injection ($ and . keys in user input).
// Sanitizes req.body, req.query and req.params in place (Express 4/5 compatible).
function sanitizeValue(value) {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const clean = {};
    for (const key of Object.keys(value)) {
      if (!key.includes('$') && !key.includes('.')) {
        clean[key] = sanitizeValue(value[key]);
      }
    }
    return clean;
  }
  return value;
}

app.use((req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeValue(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeValue(req.params);
  }
  next();
});

// ============================================================
// CORS & SECURITY HEADERS
// ============================================================

// CORS: explicit origin allowlist via CLIENT_ORIGINS env var
// Production mode: no localhost fallbacks, only explicitly configured origins
app.use(cors(buildCorsOptions()));

// Security headers middleware (helmet-lite replacement)
app.use((req, res, next) => {
  // Prevent clickjacking
  res.setHeader('X-Frame-Options', 'DENY');
  // Prevent MIME type sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // XSS protection
  res.setHeader('X-XSS-Protection', '1; mode=block');
  // Referrer policy
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Permissions policy (previously Feature-Policy)
  res.setHeader(
    'Permissions-Policy',
    'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()'
  );
  next();
});

// Body parser with size limits
app.use(express.json({
  limit: '10mb',
  verify: (req, res, buf) => {
    req.body = buf.toString('utf8') === '' ? {} : JSON.parse(buf.toString('utf8'));
  },
}));

// ============================================================
// ROUTES
// ============================================================

// Health check endpoint for cloud platform readiness probes
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/ai', aiRoutes);

// ============================================================
// ERROR HANDLING
// ============================================================

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    errors: [],
  });
});

// Global error handler
app.use((err, req, res, next) => {
  let statusCode = err.statusCode || err.status || 500;
  const isClientError = statusCode >= 400 && statusCode < 500;

  // Mongoose ValidationError
  if (err.name === 'ValidationError') {
    statusCode = 400;
  }

  // Mongoose CastError (invalid ObjectId)
  if (err.name === 'CastError') {
    statusCode = 400;
  }

  // Zod validation error
  if (err instanceof ZodError) {
    statusCode = 400;
  }

  // MongoDB duplicate key error (e.g., unique email constraint violation)
  if (err.code === 11000) {
    statusCode = 409;
  }

  // Log errors (include stack trace only in development)
  const logMessage = isClientError
    ? `Request error (${statusCode}): ${err.message}`
    : `Server error (${statusCode}): ${err.message}`;

  if (statusCode >= 500) {
    console.error(logMessage);
    // Log full stack only in development for debugging
    if (!isProduction) {
      console.error(err.stack);
    }
  } else {
    console.error(logMessage);
  }

  // Build response (sanitize stack traces in production)
  const response = {
    success: false,
    message: statusCode >= 500 ? 'Internal server error' : err.message,
    errors: Array.isArray(err.errors) ? err.errors : [],
  };

  // Never leak stack traces in production
  if (!isProduction && err.stack && statusCode >= 500) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
});

// ============================================================
// SERVER STARTUP
// ============================================================

async function startServer() {
  try {
    await connectDB();

    const server = app.listen(PORT, () => {
      console.log(`TaskMatrix backend listening on port ${PORT}`);
      console.log(`Environment: ${isProduction ? 'production' : 'development'}`);
    });

    // Graceful shutdown handling
    process.on('SIGTERM', () => {
      console.log('SIGTERM received, closing server...');
      server.close(() => {
        console.log('Server closed');
        process.exit(0);
      });
    });

    process.on('SIGINT', () => {
      console.log('SIGINT received, closing server...');
      server.close(() => {
        console.log('Server closed');
        process.exit(0);
      });
    });
  } catch (err) {
    console.error(`Failed to start server: ${err.message}`);
    process.exit(1);
  }
}

startServer();