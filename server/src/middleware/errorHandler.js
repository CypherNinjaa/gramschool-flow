import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/schemaHelpers.js';

/**
 * Wrap an async Express route handler so rejected promises pass to errorHandler.
 * @param {(req: any, res: any, next: any) => Promise<any>} fn
 */
export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

/**
 * Fallback 404 handler for unmatched API routes.
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    error: 'Not found',
    path: req.originalUrl,
    message: {
      en: `Route ${req.method} ${req.originalUrl} was not found`,
      hi: `मार्ग ${req.method} ${req.originalUrl} उपलब्ध नहीं है`,
    },
  });
}

/**
 * Centralized Express error handler translating Mongoose, JWT, and AppError into consistent JSON.
 */
export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      message: err.bilingualMessage,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({
      error: `Invalid identifier for ${err.path}`,
      message: {
        en: 'Invalid ID format provided.',
        hi: 'प्रदान की गई आईडी का प्रारूप अमान्य है।',
      },
    });
  }

  if (err?.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e) => ({
      path: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      error: 'Database validation failed',
      details,
      message: {
        en: 'Submitted record failed schema validation.',
        hi: 'डेटाबेस सत्यापन विफल रहा।',
      },
    });
  }

  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    return res.status(409).json({
      error: `Duplicate record for ${fields.join(', ') || 'unique field'}`,
      message: {
        en: 'A record with the same unique key already exists.',
        hi: 'इसी पहचान के साथ एक रिकॉर्ड पहले से मौजूद है।',
      },
    });
  }

  if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError') {
    return res.status(401).json({
      error: 'Invalid or expired authentication token',
      message: {
        en: 'Please sign in again.',
        hi: 'कृपया पुनः लॉगिन करें।',
      },
    });
  }

  logger.error(
    {
      err,
      method: req.method,
      path: req.originalUrl,
    },
    'Unhandled server error'
  );

  return res.status(500).json({
    error: env.NODE_ENV === 'production' ? 'Internal server error' : err.message || 'Internal server error',
    message: {
      en: 'An unexpected server error occurred. Please try again.',
      hi: 'सर्वर में अप्रत्याशित त्रुटि हुई। कृपया पुनः प्रयास करें।',
    },
  });
}
