import mongoose from 'mongoose';
import { z } from 'zod';
import { ApiError } from './apiError.js';

export function isValidObjectId(value) {
  return typeof value === 'string' && mongoose.Types.ObjectId.isValid(value) && String(new mongoose.Types.ObjectId(value)) === value;
}

export function assertObjectId(value, fieldName = 'id') {
  if (!isValidObjectId(value)) {
    throw new ApiError(400, `Invalid ${fieldName}.`, 'INVALID_ID');
  }
  return value;
}

export const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => isValidObjectId(val), { message: 'Invalid ObjectId format' });
