import { Router } from 'express';
import { z } from 'zod';
import {
  handleAttendanceReport,
  handleLessonReady,
  handleReminderLog,
} from '../controllers/webhookController.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { verifyN8nSecret } from '../middleware/verifyN8nSecret.js';
import {
  REMINDER_CHANNELS,
  REMINDER_STATUSES,
  REMINDER_TYPES,
} from '../models/ReminderLog.js';
import {
  bilingualOptionalSchema,
  bilingualRequiredSchema,
  dateYmdSchema,
  languageSchema,
  objectIdSchema,
  optionalObjectIdSchema,
} from '../utils/validationSchemas.js';

const router = Router();

router.use(verifyN8nSecret);

const lessonReadySchema = z.object({
  lessonPlanId: optionalObjectIdSchema,
  schoolId: objectIdSchema,
  classId: objectIdSchema,
  teacherId: objectIdSchema,
  weekStartDate: dateYmdSchema,
  subject: bilingualRequiredSchema,
  curriculumUnit: bilingualOptionalSchema,
  days: z.array(z.record(z.any())).min(1).max(6),
  n8nExecutionId: z.string().trim().optional().default(''),
});

const attendanceReportSchema = z.object({
  schoolId: objectIdSchema,
  teacherId: optionalObjectIdSchema,
  classId: optionalObjectIdSchema,
  digest: bilingualRequiredSchema,
  chronicAbsentees: z.array(z.record(z.any())).optional().default([]),
  n8nExecutionId: z.string().trim().optional().default(''),
});

const reminderLogSchema = z.object({
  schoolId: objectIdSchema,
  teacherId: objectIdSchema,
  classId: optionalObjectIdSchema,
  type: z.enum(REMINDER_TYPES).optional().default('feedback'),
  channel: z.enum(REMINDER_CHANNELS).optional().default('in_app'),
  language: languageSchema.optional().default('hi'),
  title: bilingualOptionalSchema,
  message: bilingualRequiredSchema,
  status: z.enum(REMINDER_STATUSES).optional().default('sent'),
  n8nExecutionId: z.string().trim().optional().default(''),
});

router.post(
  '/lesson-ready',
  validate({ body: lessonReadySchema }),
  asyncHandler(handleLessonReady)
);
router.post(
  '/attendance-report',
  validate({ body: attendanceReportSchema }),
  asyncHandler(handleAttendanceReport)
);
router.post(
  '/reminder-log',
  validate({ body: reminderLogSchema }),
  asyncHandler(handleReminderLog)
);

export default router;
