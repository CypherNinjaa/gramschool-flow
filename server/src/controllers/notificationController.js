import { ReminderLog } from '../models/ReminderLog.js';
import { AppError } from '../utils/schemaHelpers.js';

/**
 * GET /api/notifications
 */
export async function listNotifications(req, res) {
  const { status } = req.validated.query;
  const filter = { schoolId: req.user.schoolId };

  if (req.user.role === 'teacher') {
    filter.teacherId = req.user._id;
  }
  if (status) {
    filter.status = status;
  }

  const notifications = await ReminderLog.find(filter)
    .sort({ sentAt: -1 })
    .limit(100)
    .lean();

  res.status(200).json({ notifications });
}

/**
 * PATCH /api/notifications/:id/ack
 */
export async function acknowledgeNotification(req, res) {
  const { id } = req.validated.params;

  const filter = {
    _id: id,
    schoolId: req.user.schoolId,
  };
  if (req.user.role === 'teacher') {
    filter.teacherId = req.user._id;
  }

  const notification = await ReminderLog.findOneAndUpdate(
    filter,
    {
      $set: {
        status: 'acknowledged',
        acknowledgedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!notification) {
    throw new AppError(404, 'Notification not found.', 'सूचना नहीं मिली।');
  }

  res.status(200).json({ notification });
}
