import { ApiError } from '../utils/apiError.js';

export function validateBody(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(
        new ApiError(
          400,
          details[0]?.message || 'Request validation failed.',
          'VALIDATION_ERROR',
          { details }
        )
      );
    }
    req.body = parsed.data;
    return next();
  };
}
