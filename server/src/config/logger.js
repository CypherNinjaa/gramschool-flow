import pino from 'pino';
import { env } from './env.js';

/**
 * Structured application logger.
 */
export const logger = pino({
  name: 'gramschool-flow-api',
  level: env.LOG_LEVEL,
});
