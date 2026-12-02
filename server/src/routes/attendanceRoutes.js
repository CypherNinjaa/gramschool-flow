import { Router } from 'express';
import { z } from 'zod';
import {
  getAttendance,
  getAttendanceReport,
  saveAttendance,
} from '../controllers/attendanceController.js';
import { requireAuth, requireAuthOrN8nSecret } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { ATTENDANCE_STATUSES } from '../models/AttendanceRecord.js';
import {
  dateYmdSchema,
  objectIdSchema,
  optionalObjectIdSchema,
} from '../utils/validationSchemas.js';

const router = Router();

const getAttendanceQuerySchema = z.object({
  classId: optionalObjectIdSchema,
  date: dateYmdSchema.optional(),
});

const saveAttendanceBodySchema = z.object({
  classId: objectIdSchema,
  date: dateYmdSchema,
  entries: z
    .array(
      z.object({
        studentId: objectIdSchema,
        status: z.enum(ATTENDANCE_STATUSES),
        note: z.string().trim().optional().default(''),
      })
    )
    .min(1),
  clientMutationId: z.string().trim().min(1).optional(),
  deviceTimestamp: z.string().datetime().optional(),
});

const reportQuerySchema = z.object({
  schoolId: optionalObjectIdSchema,
  days: z.coerce.number().int().min(1).max(90).optional().default(7),
});

router.get(
  '/report',
  requireAuthOrN8nSecret,
  validate({ query: reportQuerySchema }),
  asyncHandler(getAttendanceReport)
);
router.get(
  '/',
  requireAuth,
  validate({ query: getAttendanceQuerySchema }),
  asyncHandler(getAttendance)
);
router.post(
  '/',
  requireAuth,
  validate({ body: saveAttendanceBodySchema }),
  asyncHandler(saveAttendance)
);

export default router;
