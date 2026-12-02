import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

if (!global._mongooseCache) {
  global._mongooseCache = { conn: null, promise: null };
}

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * Establish or reuse a cached Mongoose connection safe for both local Node and Vercel serverless.
 * @param {string} [uri]
 * @returns {Promise<typeof mongoose>}
 */
export async function connectDB(uri = env.MONGODB_URI) {
  const cache = global._mongooseCache;

  if (cache.conn && mongoose.connection.readyState === 1) {
    return cache.conn;
  }

  if (mongoose.connection.readyState === 1) {
    cache.conn = mongoose;
    return cache.conn;
  }

  if (!cache.promise) {
    cache.promise = mongoose
      .connect(uri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
      })
      .then((mongooseInstance) => {
        logger.info({ db: mongooseInstance.connection.name }, 'MongoDB connected');
        return mongooseInstance;
      })
      .catch((error) => {
        cache.promise = null;
        cache.conn = null;
        throw error;
      });
  }

  cache.conn = await cache.promise;
  return cache.conn;
}

/**
 * Return current MongoDB connection health status.
 */
export function getDbStatus() {
  const readyState = mongoose.connection.readyState;
  return {
    connected: readyState === 1,
    readyState,
    state: READY_STATE_LABELS[readyState] ?? 'unknown',
    name: mongoose.connection.name || null,
  };
}

/**
 * Gracefully close the Mongoose connection and clear cache.
 */
export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  global._mongooseCache = { conn: null, promise: null };
}
