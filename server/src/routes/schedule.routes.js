import { Router } from 'express';
import { z } from 'zod';
import { ScheduleSlot } from '../models/ScheduleSlot.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertObjectId, objectIdSchema } from '../utils/objectId.js';
import { DAY_NAMES } from '../utils/time.js';
import { buildCsv } from '../utils/csv.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { validateScheduleCandidate } from '../services/scheduleConflictService.js';
import { autoGenerateSchedules } from '../services/scheduleAutoGenerator.js';

const router = Router();

const createSlotSchema = z.object({
  schoolId: objectIdSchema.optional(),
  classId: objectIdSchema,
  teacherId: objectIdSchema,
  subjectId: objectIdSchema,
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  startTime: z.string().trim().min(4),
  endTime: z.string().trim().min(4),
  room: z.string().trim().optional(),
  notes: z.string().trim().optional().default(''),
});

const updateSlotSchema = z
  .object({
    classId: objectIdSchema.optional(),
    teacherId: objectIdSchema.optional(),
    subjectId: objectIdSchema.optional(),
    dayOfWeek: z.coerce.number().int().min(0).max(6).optional(),
    startTime: z.string().trim().min(4).optional(),
    endTime: z.string().trim().min(4).optional(),
    room: z.string().trim().optional(),
    notes: z.string().trim().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required to update.',
  });

const moveSlotSchema = z.object({
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  startTime: z.string().trim().min(4),
  endTime: z.string().trim().min(4),
  teacherId: objectIdSchema.optional(),
  subjectId: objectIdSchema.optional(),
  classId: objectIdSchema.optional(),
  room: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

const autoGenerateSchema = z.object({
  schoolId: objectIdSchema.optional(),
  scope: z.enum(['class', 'school']).default('class'),
  classId: objectIdSchema.optional().nullable(),
  mode: z.enum(['fill-empty', 'replace']).default('fill-empty'),
  dayPreset: z.enum(['mon-fri', 'mon-sat', 'mon-sun', 'school-weekdays']).default('mon-sat'),
  includeDays: z.array(z.coerce.number().int().min(0).max(6)).optional(),
  strictSubjectMatch: z.boolean().default(true),
  startTime: z.string().trim().min(4).optional().nullable(),
  endTime: z.string().trim().min(4).optional().nullable(),
  slotMinutes: z.coerce.number().int().min(15).max(180).optional().nullable(),
  breakEnabled: z.boolean().optional().nullable(),
  breakStartTime: z.string().trim().min(4).optional().nullable(),
  breakEndTime: z.string().trim().min(4).optional().nullable(),
  breakLabel: z.string().trim().max(40).optional().nullable(),
  saveTimingsToSchool: z.boolean().default(true),
});

function populateSlot(query) {
  return query
    .populate('classId', '_id name section roomNumber')
    .populate('teacherId', '_id fullName employeeCode status')
    .populate('subjectId', '_id name code colorToken');
}

function buildScheduleFilter(req) {
  const filter = {};
  if (req.user.role === 'student') {
    filter.schoolId = req.user.schoolId;
    filter.classId = req.user.classId;
  } else if (req.user.role === 'teacher') {
    filter.schoolId = req.user.schoolId;
  } else if (req.query.schoolId) {
    filter.schoolId = assertObjectId(String(req.query.schoolId), 'schoolId');
  }

  if (req.user.role !== 'student') {
    if (req.query.classId) {
      filter.classId = assertObjectId(String(req.query.classId), 'classId');
    }
    if (req.query.teacherId) {
      filter.teacherId = assertObjectId(String(req.query.teacherId), 'teacherId');
    }
  }
  if (req.query.dayOfWeek !== undefined && req.query.dayOfWeek !== '') {
    const day = Number(req.query.dayOfWeek);
    if (!Number.isInteger(day) || day < 0 || day > 6) {
      throw new ApiError(400, 'dayOfWeek must be an integer between 0 and 6.', 'INVALID_DAY');
    }
    filter.dayOfWeek = day;
  }

  return filter;
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const filter = buildScheduleFilter(req);
    const slots = await populateSlot(ScheduleSlot.find(filter))
      .sort({ dayOfWeek: 1, startMin: 1 })
      .lean();

    res.json({ slots });
  })
);

router.get(
  '/availability',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.schoolId) {
      filter.schoolId = assertObjectId(String(req.query.schoolId), 'schoolId');
    }

    const slots = await populateSlot(ScheduleSlot.find(filter))
      .sort({ dayOfWeek: 1, startMin: 1 })
      .lean();

    res.json({ slots });
  })
);

router.get(
  '/export',
  requireAuth,
  asyncHandler(async (req, res) => {
    const filter = buildScheduleFilter(req);
    const slots = await populateSlot(ScheduleSlot.find(filter))
      .sort({ dayOfWeek: 1, startMin: 1 })
      .lean();

    const headers = [
      'Day',
      'Start Time',
      'End Time',
      'Class',
      'Section',
      'Subject',
      'Subject Code',
      'Teacher',
      'Employee Code',
      'Room',
      'Notes',
    ];

    const rows = slots.map((slot) => [
      DAY_NAMES[slot.dayOfWeek] ?? String(slot.dayOfWeek),
      slot.startTime,
      slot.endTime,
      slot.classId?.name ?? '',
      slot.classId?.section ?? '',
      slot.subjectId?.name ?? '',
      slot.subjectId?.code ?? '',
      slot.teacherId?.fullName ?? '',
      slot.teacherId?.employeeCode ?? '',
      slot.room || slot.classId?.roomNumber || '',
      slot.notes || '',
    ]);

    const csv = buildCsv(headers, rows);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="schedule-export.csv"');
    res.status(200).send(csv);
  })
);

router.post(
  '/',
  requireAuth,
  requireAdmin,
  validateBody(createSlotSchema),
  asyncHandler(async (req, res) => {
    const validated = await validateScheduleCandidate({
      schoolId: req.body.schoolId,
      classId: req.body.classId,
      teacherId: req.body.teacherId,
      subjectId: req.body.subjectId,
      dayOfWeek: req.body.dayOfWeek,
      startTime: req.body.startTime,
      endTime: req.body.endTime,
    });

    const created = await ScheduleSlot.create({
      schoolId: validated.schoolId,
      classId: req.body.classId,
      teacherId: req.body.teacherId,
      subjectId: req.body.subjectId,
      dayOfWeek: req.body.dayOfWeek,
      startTime: req.body.startTime,
      endTime: req.body.endTime,
      startMin: validated.startMin,
      endMin: validated.endMin,
      room: req.body.room !== undefined ? req.body.room : validated.classRoom.roomNumber || '',
      notes: req.body.notes ?? '',
    });

    const populated = await populateSlot(ScheduleSlot.findById(created._id)).lean();
    res.status(201).json({ slot: populated });
  })
);

router.post(
  '/auto-generate',
  requireAuth,
  requireAdmin,
  validateBody(autoGenerateSchema),
  asyncHandler(async (req, res) => {
    const resolvedSchoolId = req.body.schoolId || String(req.user.schoolId);
    const result = await autoGenerateSchedules({
      schoolId: resolvedSchoolId,
      scope: req.body.scope,
      classId: req.body.classId || null,
      mode: req.body.mode,
      dayPreset: req.body.dayPreset,
      includeDays: req.body.includeDays,
      strictSubjectMatch: req.body.strictSubjectMatch,
      startTime: req.body.startTime,
      endTime: req.body.endTime,
      slotMinutes: req.body.slotMinutes,
      breakEnabled: req.body.breakEnabled,
      breakStartTime: req.body.breakStartTime,
      breakEndTime: req.body.breakEndTime,
      breakLabel: req.body.breakLabel,
      saveTimingsToSchool: req.body.saveTimingsToSchool,
    });
    res.json(result);
  })
);

router.patch(
  '/:id',
  requireAuth,
  requireAdmin,
  validateBody(updateSlotSchema),
  asyncHandler(async (req, res) => {
    const id = assertObjectId(req.params.id, 'slotId');
    const existing = await ScheduleSlot.findById(id);
    if (!existing) {
      throw new ApiError(404, 'Schedule slot not found.', 'SLOT_NOT_FOUND');
    }

    const candidate = {
      schoolId: String(existing.schoolId),
      classId: req.body.classId ?? String(existing.classId),
      teacherId: req.body.teacherId ?? String(existing.teacherId),
      subjectId: req.body.subjectId ?? String(existing.subjectId),
      dayOfWeek: req.body.dayOfWeek ?? existing.dayOfWeek,
      startTime: req.body.startTime ?? existing.startTime,
      endTime: req.body.endTime ?? existing.endTime,
      excludeId: existing._id,
    };

    const validated = await validateScheduleCandidate(candidate);

    existing.classId = candidate.classId;
    existing.teacherId = candidate.teacherId;
    existing.subjectId = candidate.subjectId;
    existing.dayOfWeek = candidate.dayOfWeek;
    existing.startTime = candidate.startTime;
    existing.endTime = candidate.endTime;
    existing.startMin = validated.startMin;
    existing.endMin = validated.endMin;
    if (req.body.room !== undefined) existing.room = req.body.room;
    if (req.body.notes !== undefined) existing.notes = req.body.notes;

    await existing.save();

    const populated = await populateSlot(ScheduleSlot.findById(existing._id)).lean();
    res.json({ slot: populated });
  })
);

router.patch(
  '/:id/move',
  requireAuth,
  requireAdmin,
  validateBody(moveSlotSchema),
  asyncHandler(async (req, res) => {
    const id = assertObjectId(req.params.id, 'slotId');
    const existing = await ScheduleSlot.findById(id);
    if (!existing) {
      throw new ApiError(404, 'Schedule slot not found.', 'SLOT_NOT_FOUND');
    }

    const candidate = {
      schoolId: String(existing.schoolId),
      classId: req.body.classId ?? String(existing.classId),
      teacherId: req.body.teacherId ?? String(existing.teacherId),
      subjectId: req.body.subjectId ?? String(existing.subjectId),
      dayOfWeek: req.body.dayOfWeek,
      startTime: req.body.startTime,
      endTime: req.body.endTime,
      excludeId: existing._id,
    };

    const validated = await validateScheduleCandidate(candidate);

    existing.classId = candidate.classId;
    existing.teacherId = candidate.teacherId;
    existing.subjectId = candidate.subjectId;
    existing.dayOfWeek = candidate.dayOfWeek;
    existing.startTime = candidate.startTime;
    existing.endTime = candidate.endTime;
    existing.startMin = validated.startMin;
    existing.endMin = validated.endMin;
    if (req.body.room !== undefined) existing.room = req.body.room;
    if (req.body.notes !== undefined) existing.notes = req.body.notes;

    await existing.save();

    const populated = await populateSlot(ScheduleSlot.findById(existing._id)).lean();
    res.json({ slot: populated });
  })
);

router.delete(
  '/:id',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = assertObjectId(req.params.id, 'slotId');
    const deleted = await ScheduleSlot.findByIdAndDelete(id).lean();
    if (!deleted) {
      throw new ApiError(404, 'Schedule slot not found.', 'SLOT_NOT_FOUND');
    }

    res.json({ deleted: true, id: String(deleted._id) });
  })
);

export default router;
