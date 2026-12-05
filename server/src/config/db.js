import mongoose from 'mongoose';
import { env } from './env.js';
import { ensureStudentIndexes } from '../models/Student.js';

export async function connectDB(uri = env.mongodbUri) {
  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(uri);
  }
  await ensureStudentIndexes();
  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
