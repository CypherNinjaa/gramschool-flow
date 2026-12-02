import { Router } from 'express';
import { z } from 'zod';
import {
  createStaffUser,
  getAdminOverview,
  updateSchoolProfile,
  updateStaffUser,
} from '../controllers/adminController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { USER_ROLES } from '../models/User.js';
import {
  bilingualRequiredSchema,
  idParamSchema,
  languageSchema,
  objectIdSchema,
} from '../utils/validationSchemas.js';

const router = Router();

router.use(requireAuth, requireRole('admin', 'headmaster'));

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(20),
  password: z.string().min(6).max(100),
  role: z.enum(USER_ROLES).optional().default('teacher'),
  preferredLanguage: languageSchema.optional().default('hi'),
  assignedClassIds: z.array(objectIdSchema).optional().default([]),
});

const updateUserSchema = z
  .object({
    isActive: z.boolean().optional(),
    role: z.enum(USER_ROLES).optional(),
    assignedClassIds: z.array(objectIdSchema).optional(),
  })
  .refine(
    (data) =>
      data.isActive !== undefined ||
      data.role !== undefined ||
      data.assignedClassIds !== undefined,
    { message: 'At least one field must be provided to update' }
  );

const updateSchoolSchema = z.object({
  name: bilingualRequiredSchema.optional(),
  village: z.string().trim().max(120).optional(),
  block: z.string().trim().max(120).optional(),
  district: z.string().trim().max(120).optional(),
  state: z.string().trim().max(120).optional(),
  academicYear: z.string().trim().max(32).optional(),
});

router.get('/overview', asyncHandler(getAdminOverview));
router.post('/users', validate({ body: createUserSchema }), asyncHandler(createStaffUser));
router.patch(
  '/users/:id',
  validate({ params: idParamSchema, body: updateUserSchema }),
  asyncHandler(updateStaffUser)
);
router.patch(
  '/school',
  validate({ body: updateSchoolSchema }),
  asyncHandler(updateSchoolProfile)
);

export default router;
