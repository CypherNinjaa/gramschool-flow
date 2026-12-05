import { ZodError } from 'zod';
import { ApiError } from '../utils/apiError.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route ${req.method} ${req.originalUrl} not found.`,
    code: 'NOT_FOUND',
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ApiError) {
    const payload = {
      error: err.message,
      code: err.code,
    };
    if (err.details !== undefined) {
      payload.details = err.details;
    }
    if (err.conflict !== undefined) {
      payload.conflict = err.conflict;
    }
    return res.status(err.statusCode).json(payload);
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    return res.status(400).json({
      error: details[0]?.message || 'Validation failed.',
      code: 'VALIDATION_ERROR',
      details,
    });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({
      error: `Invalid identifier for ${err.path || 'field'}.`,
      code: 'INVALID_ID',
    });
  }

  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern || err.keyValue || {});
    const fieldList = fields.length > 0 ? fields.join(', ') : 'unique field';
    return res.status(409).json({
      error: `A record with the same ${fieldList} already exists.`,
      code: 'DUPLICATE_KEY',
      details: err.keyValue || undefined,
    });
  }

  if (err?.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e) => ({
      path: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      error: details[0]?.message || 'Database validation error.',
      code: 'VALIDATION_ERROR',
      details,
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Malformed JSON request body.',
      code: 'INVALID_JSON',
    });
  }

  // eslint-disable-next-line no-console
  console.error('Unhandled server error:', err);
  return res.status(500).json({
    error: 'Internal server error.',
    code: 'INTERNAL_SERVER_ERROR',
  });
}
