import { Router } from 'express';
import { z } from 'zod';
import { getMe, login, register, updateLanguage } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { USER_ROLES } from '../models/User.js';
import { languageSchema, optionalObjectIdSchema } from '../utils/validationSchemas.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(20),
  password: z.string().min(6).max(100),
  role: z.enum(USER_ROLES).optional(),
  schoolId: optionalObjectIdSchema,
  preferredLanguage: languageSchema.optional(),
});

const loginSchema = z.object({
  phone: z.string().trim().min(5).max(20),
  password: z.string().min(1),
});

const languageUpdateSchema = z.object({
  preferredLanguage: languageSchema,
});

router.post('/register', validate({ body: registerSchema }), asyncHandler(register));
router.post('/login', validate({ body: loginSchema }), asyncHandler(login));
router.get('/me', requireAuth, asyncHandler(getMe));
router.patch(
  '/language',
  requireAuth,
  validate({ body: languageUpdateSchema }),
  asyncHandler(updateLanguage)
);

export default router;
