import crypto from 'node:crypto';
import { z } from 'zod';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { ClassRoom } from '../models/ClassRoom.js';
import { FeedbackEntry } from '../models/FeedbackEntry.js';
import { LESSON_STATUSES, LESSON_STATUS_RANK, LessonPlan } from '../models/LessonPlan.js';
import { ReminderLog } from '../models/ReminderLog.js';
import { School } from '../models/School.js';
import { Student } from '../models/Student.js';
import { SyncLog } from '../models/SyncLog.js';
import { isValidObjectId } from '../utils/schemaHelpers.js';
import { createHeadmasterAbsenteeAlerts, detectChronicAbsentees } from './absenteeismDetector.js';
import { triggerAttendanceWebhook } from './n8nClient.js';

const attendancePayloadSchema = z.object({
  classId: z.string().refine(isValidObjectId, 'Invalid classId'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD'),
  entries: z
    .array(
      z.object({
        studentId: z.string().refine(isValidObjectId, 'Invalid studentId'),
        status: z.enum(['present', 'absent', 'late', 'half_day']),
        note: z.string().optional().default(''),
      })
    )
    .min(1),
  deviceTimestamp: z.string().datetime().optional(),
});

const feedbackPayloadSchema = z.object({
  classId: z.string().refine(isValidObjectId, 'Invalid classId'),
  studentId: z.string().refine(isValidObjectId, 'Invalid studentId').optional().nullable(),
  lessonPlanId: z.string().refine(isValidObjectId, 'Invalid lessonPlanId').optional().nullable(),
  language: z.enum(['hi', 'en']).optional(),
  engagementScore: z.coerce.number().int().min(1).max(5),
  comprehensionLevel: z.enum(['low', 'medium', 'high']),
  notes: z.string().trim().min(1),
  tags: z.array(z.string()).optional().default([]),
});

const lessonStatusPayloadSchema = z.object({
  lessonPlanId: z.string().refine(isValidObjectId, 'Invalid lessonPlanId'),
  status: z.enum(LESSON_STATUSES),
});

/**
 * Compute attendance status summary counts from entries.
 * @param {Array<{ status: string }>} entries
 */
export function summarizeAttendanceEntries(entries) {
  const summary = {
    present: 0,
    absent: 0,
    late: 0,
    halfDay: 0,
    total: entries.length,
  };
  for (const entry of entries) {
    if (entry.status === 'present') summary.present += 1;
    else if (entry.status === 'absent') summary.absent += 1;
    else if (entry.status === 'late') summary.late += 1;
    else if (entry.status === 'half_day') summary.halfDay += 1;
  }
  return summary;
}

/**
 * Hydrate an offline device with school, roster, lesson plans, attendance, feedback, and notifications.
 * @param {Record<string, any>} user
 */
export async function bootstrapUserWorkspace(user) {
  const schoolId = user.schoolId;
  const notificationFilter =
    user.role === 'teacher' ? { schoolId, teacherId: user._id } : { schoolId };

  const [school, classes, students, lessons, attendance, feedback, notifications] =
    await Promise.all([
      School.findById(schoolId).lean(),
      ClassRoom.find({ schoolId, isActive: true }).sort({ grade: 1 }).lean(),
      Student.find({ schoolId, isActive: true }).sort({ classId: 1, rollNo: 1 }).lean(),
      LessonPlan.find({ schoolId }).sort({ weekStartDate: -1 }).limit(100).lean(),
      AttendanceRecord.find({ schoolId }).sort({ date: -1 }).limit(120).lean(),
      FeedbackEntry.find({ schoolId }).sort({ submittedAt: -1 }).limit(150).lean(),
      ReminderLog.find(notificationFilter).sort({ sentAt: -1 }).limit(100).lean(),
    ]);

  return {
    school,
    classes,
    students,
    lessons,
    attendance,
    feedback,
    notifications,
    serverTime: new Date().toISOString(),
  };
}

/**
 * Process a single attendance mutation idempotently with Last-Write-Wins & conflict logging.
 */
async function processAttendanceMutation({ user, mutation, conflicts }) {
  const parsed = attendancePayloadSchema.safeParse(mutation.payload);
  if (!parsed.success) {
    return {
      clientMutationId: mutation.clientMutationId,
      status: 'error',
      message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    };
  }

  const payload = parsed.data;
  const classDoc = await ClassRoom.findOne({ _id: payload.classId, schoolId: user.schoolId }).lean();
  if (!classDoc) {
    return {
      clientMutationId: mutation.clientMutationId,
      status: 'error',
      message: 'Class not found in user school',
    };
  }

  // 1. Idempotency check on clientMutationId
  const existingByMutation = await AttendanceRecord.findOne({
    clientMutationId: mutation.clientMutationId,
  }).lean();
  if (existingByMutation) {
    return {
      clientMutationId: mutation.clientMutationId,
      status: 'duplicate',
      entityId: String(existingByMutation._id),
      message: 'Attendance mutation already processed',
    };
  }

  const incomingDeviceTs = new Date(
    mutation.deviceTimestamp || payload.deviceTimestamp || Date.now()
  );
  const summary = summarizeAttendanceEntries(payload.entries);
  const now = new Date();

  // 2. Check existing attendance record for (classId, date)
  const existingByDate = await AttendanceRecord.findOne({
    classId: payload.classId,
    date: payload.date,
  });

  if (!existingByDate) {
    try {
      const created = await AttendanceRecord.create({
        schoolId: user.schoolId,
        classId: payload.classId,
        markedBy: user._id,
        date: payload.date,
        entries: payload.entries,
        summary,
        clientMutationId: mutation.clientMutationId,
        deviceTimestamp: incomingDeviceTs,
        syncedAt: now,
      });

      return {
        clientMutationId: mutation.clientMutationId,
        status: 'accepted',
        entityId: String(created._id),
        message: 'Attendance created',
        _triggerAlertCheck: { classId: payload.classId, date: payload.date },
      };
    } catch (err) {
      if (err?.code === 11000) {
        const dup = await AttendanceRecord.findOne({
          clientMutationId: mutation.clientMutationId,
        }).lean();
        if (dup) {
          return {
            clientMutationId: mutation.clientMutationId,
            status: 'duplicate',
            entityId: String(dup._id),
            message: 'Attendance mutation already processed',
          };
        }
      }
      throw err;
    }
  }

  // 3. Conflict handling by deviceTimestamp (Last-Write-Wins)
  const serverDeviceTs = new Date(existingByDate.deviceTimestamp || existingByDate.updatedAt);
  const snapshot = {
    markedBy: existingByDate.markedBy,
    summary: existingByDate.summary,
    entries: existingByDate.entries,
    clientMutationId: existingByDate.clientMutationId,
    deviceTimestamp: serverDeviceTs,
  };

  if (incomingDeviceTs >= serverDeviceTs) {
    existingByDate.entries = payload.entries;
    existingByDate.summary = summary;
    existingByDate.markedBy = user._id;
    existingByDate.clientMutationId = mutation.clientMutationId;
    existingByDate.deviceTimestamp = incomingDeviceTs;
    existingByDate.syncedAt = now;
    await existingByDate.save();

    conflicts.push({
      clientMutationId: mutation.clientMutationId,
      entity: 'attendance',
      entityId: String(existingByDate._id),
      reason: `Concurrent offline attendance for ${payload.date} overwritten via Last-Write-Wins`,
      resolution: 'lww_incoming_wins',
      deviceTimestamp: incomingDeviceTs,
      serverTimestamp: serverDeviceTs,
      overwrittenSnapshot: snapshot,
      incomingPayload: { classId: payload.classId, date: payload.date, summary },
    });

    return {
      clientMutationId: mutation.clientMutationId,
      status: 'accepted',
      entityId: String(existingByDate._id),
      conflictLogged: true,
      message: 'Attendance updated via Last-Write-Wins (previous snapshot logged for review)',
      _triggerAlertCheck: { classId: payload.classId, date: payload.date },
    };
  }

  conflicts.push({
    clientMutationId: mutation.clientMutationId,
    entity: 'attendance',
    entityId: String(existingByDate._id),
    reason: `Stale offline attendance for ${payload.date} skipped because server has newer record`,
    resolution: 'lww_server_wins',
    deviceTimestamp: incomingDeviceTs,
    serverTimestamp: serverDeviceTs,
    overwrittenSnapshot: null,
    incomingPayload: { classId: payload.classId, date: payload.date, summary },
  });

  return {
    clientMutationId: mutation.clientMutationId,
    status: 'conflict',
    entityId: String(existingByDate._id),
    message: 'Conflict: server holds newer attendance timestamp; stale write logged',
  };
}

/**
 * Process an append-only feedback mutation idempotently by clientMutationId.
 */
async function processFeedbackMutation({ user, mutation }) {
  const parsed = feedbackPayloadSchema.safeParse(mutation.payload);
  if (!parsed.success) {
    return {
      clientMutationId: mutation.clientMutationId,
      status: 'error',
      message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    };
  }

  const existing = await FeedbackEntry.findOne({
    clientMutationId: mutation.clientMutationId,
  }).lean();
  if (existing) {
    return {
      clientMutationId: mutation.clientMutationId,
      status: 'duplicate',
      entityId: String(existing._id),
      message: 'Feedback mutation already processed',
    };
  }

  const payload = parsed.data;
  const classDoc = await ClassRoom.findOne({ _id: payload.classId, schoolId: user.schoolId }).lean();
  if (!classDoc) {
    return {
      clientMutationId: mutation.clientMutationId,
      status: 'error',
      message: 'Class not found in user school',
    };
  }

  try {
    const created = await FeedbackEntry.create({
      schoolId: user.schoolId,
      classId: payload.classId,
      studentId: payload.studentId || null,
      lessonPlanId: payload.lessonPlanId || null,
      teacherId: user._id,
      language: payload.language || user.preferredLanguage || 'hi',
      engagementScore: payload.engagementScore,
      comprehensionLevel: payload.comprehensionLevel,
      notes: payload.notes,
      tags: payload.tags || [],
      clientMutationId: mutation.clientMutationId,
      deviceTimestamp: new Date(mutation.deviceTimestamp || Date.now()),
      submittedAt: new Date(),
    });

    return {
      clientMutationId: mutation.clientMutationId,
      status: 'accepted',
      entityId: String(created._id),
      message: 'Feedback entry recorded',
    };
  } catch (err) {
    if (err?.code === 11000) {
      const dup = await FeedbackEntry.findOne({
        clientMutationId: mutation.clientMutationId,
      }).lean();
      if (dup) {
        return {
          clientMutationId: mutation.clientMutationId,
          status: 'duplicate',
          entityId: String(dup._id),
          message: 'Feedback mutation already processed',
        };
      }
    }
    throw err;
  }
}

/**
 * Process a lesson status mutation enforcing monotonic progression (draft -> scheduled -> in_progress -> completed).
 */
async function processLessonStatusMutation({ user, mutation, conflicts }) {
  const parsed = lessonStatusPayloadSchema.safeParse(mutation.payload);
  if (!parsed.success) {
    return {
      clientMutationId: mutation.clientMutationId,
      status: 'error',
      message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    };
  }

  const { lessonPlanId, status: requestedStatus } = parsed.data;
  const lesson = await LessonPlan.findOne({ _id: lessonPlanId, schoolId: user.schoolId });
  if (!lesson) {
    return {
      clientMutationId: mutation.clientMutationId,
      status: 'error',
      message: 'Lesson plan not found in user school',
    };
  }

  const currentRank = LESSON_STATUS_RANK[lesson.status] ?? 0;
  const nextRank = LESSON_STATUS_RANK[requestedStatus] ?? 0;

  if (nextRank < currentRank) {
    conflicts.push({
      clientMutationId: mutation.clientMutationId,
      entity: 'lessonStatus',
      entityId: String(lesson._id),
      reason: `Monotonic status guard prevented regression from '${lesson.status}' to '${requestedStatus}'`,
      resolution: 'monotonic_preserved',
      deviceTimestamp: new Date(mutation.deviceTimestamp || Date.now()),
      serverTimestamp: lesson.updatedAt,
      overwrittenSnapshot: { status: lesson.status },
      incomingPayload: { status: requestedStatus },
    });

    return {
      clientMutationId: mutation.clientMutationId,
      status: 'conflict',
      entityId: String(lesson._id),
      message: `Monotonic guard preserved status '${lesson.status}' (cannot downgrade to '${requestedStatus}')`,
    };
  }

  if (nextRank === currentRank) {
    return {
      clientMutationId: mutation.clientMutationId,
      status: 'duplicate',
      entityId: String(lesson._id),
      message: `Lesson plan already at status '${lesson.status}'`,
    };
  }

  lesson.status = requestedStatus;
  if (requestedStatus === 'completed' && !lesson.completedAt) {
    lesson.completedAt = new Date();
  }
  await lesson.save();

  return {
    clientMutationId: mutation.clientMutationId,
    status: 'accepted',
    entityId: String(lesson._id),
    message: `Lesson status updated to '${requestedStatus}'`,
  };
}

/**
 * Process a batch of offline outbox mutations ordered by deviceTimestamp and persist SyncLog.
 * @param {{ user: Record<string, any>, deviceId: string, mutations: Array<any> }} params
 */
export async function processBatchMutations({ user, deviceId, mutations }) {
  const batchId = `batch-${crypto.randomUUID()}`;
  const ordered = [...mutations].sort(
    (a, b) => new Date(a.deviceTimestamp || 0).getTime() - new Date(b.deviceTimestamp || 0).getTime()
  );

  const results = [];
  const conflicts = [];
  const attendanceChecks = new Map();

  let acceptedCount = 0;
  let duplicateCount = 0;
  let conflictCount = 0;
  let errorCount = 0;

  for (const mutation of ordered) {
    try {
      let outcome;
      if (mutation.entity === 'attendance') {
        outcome = await processAttendanceMutation({ user, mutation, conflicts });
      } else if (mutation.entity === 'feedback') {
        outcome = await processFeedbackMutation({ user, mutation });
      } else if (mutation.entity === 'lessonStatus') {
        outcome = await processLessonStatusMutation({ user, mutation, conflicts });
      } else {
        outcome = {
          clientMutationId: mutation.clientMutationId,
          status: 'error',
          message: `Unsupported entity '${mutation.entity}'`,
        };
      }

      if (outcome._triggerAlertCheck) {
        const key = `${outcome._triggerAlertCheck.classId}:${outcome._triggerAlertCheck.date}`;
        attendanceChecks.set(key, outcome._triggerAlertCheck);
        delete outcome._triggerAlertCheck;
      }

      if (outcome.status === 'accepted') acceptedCount += 1;
      else if (outcome.status === 'duplicate') duplicateCount += 1;
      else if (outcome.status === 'conflict') conflictCount += 1;
      else errorCount += 1;

      if (outcome.conflictLogged && outcome.status === 'accepted') {
        conflictCount += 1;
      }

      results.push(outcome);
    } catch (err) {
      errorCount += 1;
      results.push({
        clientMutationId: mutation.clientMutationId,
        status: 'error',
        message: err?.message || 'Unexpected mutation processing error',
      });
    }
  }

  await SyncLog.create({
    schoolId: user.schoolId,
    userId: user._id,
    deviceId,
    batchId,
    totalMutations: ordered.length,
    acceptedCount,
    duplicateCount,
    conflictCount,
    errorCount,
    conflicts,
    syncedAt: new Date(),
  });

  // Evaluate chronic absenteeism & notify n8n for updated attendance records
  for (const check of attendanceChecks.values()) {
    const chronicAbsentees = await detectChronicAbsentees({
      schoolId: user.schoolId,
      classId: check.classId,
    });
    if (chronicAbsentees.length > 0) {
      await createHeadmasterAbsenteeAlerts({
        schoolId: user.schoolId,
        classId: check.classId,
        chronicAbsentees,
        triggerDate: check.date,
      });
    }
    await triggerAttendanceWebhook({
      schoolId: String(user.schoolId),
      classId: String(check.classId),
      date: check.date,
      teacherId: String(user._id),
      chronicAbsentees,
    });
  }

  return {
    batchId,
    serverTime: new Date().toISOString(),
    results,
  };
}

/**
 * Pull delta changes updated after `since` ISO timestamp for the user's school.
 * @param {{ user: Record<string, any>, since?: string }} params
 */
export async function pullDeltaUpdates({ user, since }) {
  const sinceDate = since ? new Date(since) : new Date(0);
  const schoolId = user.schoolId;

  const notificationFilter =
    user.role === 'teacher'
      ? { schoolId, teacherId: user._id, updatedAt: { $gt: sinceDate } }
      : { schoolId, updatedAt: { $gt: sinceDate } };

  const syncConflictFilter =
    user.role === 'teacher'
      ? { schoolId, userId: user._id, conflictCount: { $gt: 0 }, updatedAt: { $gt: sinceDate } }
      : { schoolId, conflictCount: { $gt: 0 }, updatedAt: { $gt: sinceDate } };

  const [lessons, attendance, feedback, notifications, syncConflicts] = await Promise.all([
    LessonPlan.find({ schoolId, updatedAt: { $gt: sinceDate } }).sort({ updatedAt: 1 }).lean(),
    AttendanceRecord.find({ schoolId, updatedAt: { $gt: sinceDate } }).sort({ updatedAt: 1 }).lean(),
    FeedbackEntry.find({ schoolId, updatedAt: { $gt: sinceDate } }).sort({ updatedAt: 1 }).lean(),
    ReminderLog.find(notificationFilter).sort({ updatedAt: 1 }).lean(),
    SyncLog.find(syncConflictFilter).sort({ syncedAt: -1 }).limit(50).lean(),
  ]);

  return {
    serverTime: new Date().toISOString(),
    lessons,
    attendance,
    feedback,
    notifications,
    syncConflicts,
  };
}
