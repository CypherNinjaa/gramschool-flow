import { Router } from 'express';
import { z } from 'zod';
import {
  generateLesson,
  listLessons,
  updateLessonStatus,
} from '../controllers/lessonController.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { LESSON_STATUSES } from '../models/LessonPlan.js';
import {
  bilingualOptionalSchema,
  bilingualRequiredSchema,
  dateYmdSchema,
  idParamSchema,
  objectIdSchema,
  optionalObjectIdSchema,
} from '../utils/validationSchemas.js';

const router = Router();

const listLessonsQuerySchema = z.object({
  classId: optionalObjectIdSchema,
  weekStartDate: dateYmdSchema.optional(),
  status: z.enum(LESSON_STATUSES).optional(),
});

const generateLessonBodySchema = z.object({
  classId: objectIdSchema,
  weekStartDate: dateYmdSchema,
  subject: bilingualRequiredSchema,
  curriculumUnit: bilingualOptionalSchema,
  focusNotes: z.string().trim().max(500).optional().default(''),
});

const updateStatusBodySchema = z.object({
  status: z.enum(LESSON_STATUSES),
});

router.get(
  '/',
  requireAuth,
  validate({ query: listLessonsQuerySchema }),
  asyncHandler(listLessons)
);
router.post(
  '/generate',
  requireAuth,
  validate({ body: generateLessonBodySchema }),
  asyncHandler(generateLesson)
);
router.patch(
  '/:id/status',
  requireAuth,
  validate({ params: idParamSchema, body: updateStatusBodySchema }),
  asyncHandler(updateLessonStatus)
);

export default router;
