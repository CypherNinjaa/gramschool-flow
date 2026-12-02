import { Router } from 'express';
import { z } from 'zod';
import {
  createFeedback,
  getPendingFeedback,
  listFeedback,
} from '../controllers/feedbackController.js';
import { requireAuth, requireAuthOrN8nSecret } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { COMPREHENSION_LEVELS } from '../models/FeedbackEntry.js';
import {
  languageSchema,
  objectIdSchema,
  optionalObjectIdSchema,
} from '../utils/validationSchemas.js';

const router = Router();

const listFeedbackQuerySchema = z.object({
  classId: optionalObjectIdSchema,
  lessonPlanId: optionalObjectIdSchema,
  studentId: optionalObjectIdSchema,
});

const createFeedbackBodySchema = z.object({
  classId: objectIdSchema,
  studentId: optionalObjectIdSchema.nullable().optional(),
  lessonPlanId: optionalObjectIdSchema.nullable().optional(),
  language: languageSchema.optional(),
  engagementScore: z.coerce.number().int().min(1).max(5),
  comprehensionLevel: z.enum(COMPREHENSION_LEVELS),
  notes: z.string().trim().min(1).max(2000),
  tags: z.array(z.string().trim()).optional().default([]),
  clientMutationId: z.string().trim().min(1).optional(),
});

const pendingFeedbackQuerySchema = z.object({
  schoolId: optionalObjectIdSchema,
});

router.get(
  '/pending',
  requireAuthOrN8nSecret,
  validate({ query: pendingFeedbackQuerySchema }),
  asyncHandler(getPendingFeedback)
);
router.get(
  '/',
  requireAuth,
  validate({ query: listFeedbackQuerySchema }),
  asyncHandler(listFeedback)
);
router.post(
  '/',
  requireAuth,
  validate({ body: createFeedbackBodySchema }),
  asyncHandler(createFeedback)
);

export default router;
