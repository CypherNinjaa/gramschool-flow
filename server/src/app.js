import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { getDbStatus } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import attendanceRoutes from './routes/attendanceRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import feedbackRoutes from './routes/feedbackRoutes.js';
import lessonRoutes from './routes/lessonRoutes.js';
import masterDataRoutes from './routes/masterDataRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import syncRoutes from './routes/syncRoutes.js';
import webhookRoutes from './routes/webhookRoutes.js';

const app = express();

app.set('trust proxy', 1);
app.use(helmet());

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const vercelOrigin = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '';
      if (
        env.CLIENT_ORIGINS.includes('*') ||
        env.CLIENT_ORIGINS.includes(origin) ||
        (vercelOrigin && origin === vercelOrigin) ||
        (env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
      ) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));

if (env.LOG_LEVEL !== 'silent') {
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      logger.info(
        {
          method: req.method,
          path: req.originalUrl,
          statusCode: res.statusCode,
          durationMs: Date.now() - start,
        },
        'http_request'
      );
    });
    next();
  });
}

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'production' ? 350 : 2500,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  message: {
    error: 'Too many requests',
    message: {
      en: 'Too many requests from this device. Please wait a few minutes.',
      hi: 'इस डिवाइस से बहुत अधिक अनुरोध भेजे गए हैं। कृपया कुछ मिनट प्रतीक्षा करें।',
    },
  },
});

app.use('/api', apiLimiter);

/**
 * GET /api/health
 * Health endpoint checking Express readiness and MongoDB connection state.
 */
app.get('/api/health', (_req, res) => {
  const db = getDbStatus();
  const statusCode = db.connected ? 200 : 503;
  res.status(statusCode).json({
    status: db.connected ? 'ok' : 'degraded',
    service: 'gramschool-flow-api',
    db,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', masterDataRoutes);
app.use('/api/lessons', lessonRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/sync', syncRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/webhooks/n8n', webhookRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export { app };
export default app;
