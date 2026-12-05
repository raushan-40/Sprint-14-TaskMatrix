const path = require('node:path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const taskRoutes = require('./routes/taskRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const aiRoutes = require('./routes/aiRoutes');

// Zod validation error detector
const { ZodError } = require('zod');

const app = express();
const PORT = process.env.PORT || 5000;
// CORS configuration with explicit allowlist of trusted origins
const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'https://sprint-14-task-matrix-ten.vercel.app',
  'https://sprint-14-task-matrix-j5u80na5t-raushan5.vercel.app',
];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, etc.)
      // or requests from trusted origins
      if (!origin || ALLOWED_ORIGINS.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/ai', aiRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    errors: [],
  });
});

app.use((err, req, res, next) => {
  let statusCode = err.statusCode || 500;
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

  // Generic server error for 500+
  if (statusCode >= 500) {
    console.error(`Server error (${statusCode}):`, err.message);
  } else {
    console.error(`Request error (${statusCode}):`, err.message);
  }

  res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 ? 'Internal server error' : err.message,
    errors: Array.isArray(err.errors) ? err.errors : [],
  });
});

async function startServer() {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`TaskMatrix backend listening on port ${PORT}`);
    });
  } catch (err) {
    console.error(`Failed to start server: ${err.message}`);
    process.exit(1);
  }
}

startServer();