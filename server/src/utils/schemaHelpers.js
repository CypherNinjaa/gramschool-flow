import mongoose from 'mongoose';

/**
 * Create a Mongoose bilingual `{ en, hi }` subdocument schema definition.
 * @param {boolean} [required=true]
 */
export function createBilingualField(required = true) {
  return {
    en: { type: String, required, trim: true, default: required ? undefined : '' },
    hi: { type: String, required, trim: true, default: required ? undefined : '' },
  };
}

/**
 * Create a Mongoose bilingual `{ en: [String], hi: [String] }` array subdocument schema definition.
 */
export function createBilingualListField() {
  return {
    en: { type: [String], default: [] },
    hi: { type: [String], default: [] },
  };
}

/**
 * Custom application error with HTTP status and bilingual messages.
 */
export class AppError extends Error {
  /**
   * @param {number} statusCode
   * @param {string} enMessage
   * @param {string} [hiMessage]
   * @param {unknown} [details]
   */
  constructor(statusCode, enMessage, hiMessage = enMessage, details = undefined) {
    super(enMessage);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.bilingualMessage = { en: enMessage, hi: hiMessage };
    this.details = details;
  }
}

/**
 * Validate whether a value is a valid MongoDB ObjectId string.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidObjectId(value) {
  return typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);
}
