import { Router } from 'express';
import { z } from 'zod';
import {
  acknowledgeNotification,
  listNotifications,
} from '../controllers/notificationController.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { REMINDER_STATUSES } from '../models/ReminderLog.js';
import { idParamSchema } from '../utils/validationSchemas.js';

const router = Router();

const listNotificationsQuerySchema = z.object({
  status: z.enum(REMINDER_STATUSES).optional(),
});

router.get(
  '/',
  requireAuth,
  validate({ query: listNotificationsQuerySchema }),
  asyncHandler(listNotifications)
);
router.patch(
  '/:id/ack',
  requireAuth,
  validate({ params: idParamSchema }),
  asyncHandler(acknowledgeNotification)
);

export default router;
