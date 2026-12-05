export class ApiError extends Error {
  constructor(statusCode, message, code = 'ERROR', extras = {}) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = extras.details;
    this.conflict = extras.conflict;
  }
}
