import { z } from 'zod';
import { isValidObjectId } from './schemaHelpers.js';

export const objectIdSchema = z
  .string()
  .trim()
  .refine(isValidObjectId, 'Must be a valid ObjectId');

export const optionalObjectIdSchema = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v))
  .refine((v) => v === undefined || isValidObjectId(v), 'Must be a valid ObjectId');

export const bilingualRequiredSchema = z.object({
  en: z.string().trim().min(1),
  hi: z.string().trim().min(1),
});

export const bilingualOptionalSchema = z
  .object({
    en: z.string().trim().optional().default(''),
    hi: z.string().trim().optional().default(''),
  })
  .optional();

export const dateYmdSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted as YYYY-MM-DD');

export const languageSchema = z.enum(['hi', 'en']);

export const idParamSchema = z.object({
  id: objectIdSchema,
});
