import { Router } from 'express';
import { z } from 'zod';
import {
  createClass,
  createStudent,
  listClasses,
  listStudents,
} from '../controllers/masterDataController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import {
  bilingualRequiredSchema,
  languageSchema,
  objectIdSchema,
  optionalObjectIdSchema,
} from '../utils/validationSchemas.js';

const router = Router();

const createClassSchema = z.object({
  name: bilingualRequiredSchema,
  grade: z.coerce.number().int().min(1).max(8),
  isMultiGrade: z.boolean().optional().default(false),
  gradesCovered: z.array(z.coerce.number().int().min(1).max(8)).optional(),
  subjects: z.array(bilingualRequiredSchema).optional().default([]),
  primaryTeacherId: optionalObjectIdSchema,
  section: z.string().trim().optional().default('A'),
});

const listStudentsQuerySchema = z.object({
  classId: optionalObjectIdSchema,
});

const createStudentSchema = z.object({
  classId: objectIdSchema,
  rollNo: z.coerce.number().int().min(1),
  name: z.string().trim().min(1).max(120),
  guardianName: z.string().trim().optional().default(''),
  guardianPhone: z.string().trim().optional().default(''),
  preferredLanguage: languageSchema.optional().default('hi'),
  grade: z.coerce.number().int().min(1).max(8).optional(),
});

router.get('/classes', requireAuth, asyncHandler(listClasses));
router.post(
  '/classes',
  requireAuth,
  requireRole('teacher', 'headmaster', 'admin'),
  validate({ body: createClassSchema }),
  asyncHandler(createClass)
);

router.get(
  '/students',
  requireAuth,
  validate({ query: listStudentsQuerySchema }),
  asyncHandler(listStudents)
);
router.post(
  '/students',
  requireAuth,
  requireRole('teacher', 'headmaster', 'admin'),
  validate({ body: createStudentSchema }),
  asyncHandler(createStudent)
);

export default router;
