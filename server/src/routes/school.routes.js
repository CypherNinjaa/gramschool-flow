import { Router } from 'express';
import { z } from 'zod';
import { School } from '../models/School.js';
import { ClassRoom } from '../models/ClassRoom.js';
import { User } from '../models/User.js';
import { Student } from '../models/Student.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertObjectId } from '../utils/objectId.js';
import { parseTimeRange } from '../utils/time.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

const createSchoolSchema = z.object({
  name: z.string().trim().min(2, 'School name must be at least 2 characters.'),
  code: z.string().trim().min(2, 'School code must be at least 2 characters.'),
  address: z.string().trim().optional().default(''),
  board: z.string().trim().optional().default('CBSE'),
  academicSession: z.string().trim().optional().default('2026-27'),
  workStartTime: z.string().trim().optional().default('08:00'),
  workEndTime: z.string().trim().optional().default('15:00'),
  defaultSlotMinutes: z.coerce.number().int().min(15).max(180).optional().default(60),
  breakEnabled: z.boolean().optional().default(false),
  breakLabel: z.string().trim().max(40).optional().default('Lunch Break'),
  breakStartTime: z.string().trim().optional().default('12:00'),
  breakEndTime: z.string().trim().optional().default('12:30'),
  activeDays: z
    .array(z.coerce.number().int().min(0).max(6))
    .min(1)
    .optional()
    .default([0, 1, 2, 3, 4, 5, 6]),
  phone: z.string().trim().optional().default(''),
  email: z.string().trim().optional().default(''),
});

const updateSchoolSchema = createSchoolSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field is required to update.' }
);

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const filter = req.user.role === 'admin' ? {} : { _id: req.user.schoolId };
    const schools = await School.find(filter).sort({ createdAt: 1 }).lean();
    const schoolIds = schools.map((s) => s._id);

    const [classCounts, teacherCounts, studentCounts] = await Promise.all([
      ClassRoom.aggregate([
        { $match: { schoolId: { $in: schoolIds } } },
        { $group: { _id: '$schoolId', count: { $sum: 1 } } },
      ]),
      User.aggregate([
        { $match: { schoolId: { $in: schoolIds }, role: 'teacher' } },
        { $group: { _id: '$schoolId', count: { $sum: 1 } } },
      ]),
      Student.aggregate([
        { $match: { schoolId: { $in: schoolIds }, status: 'active' } },
        { $group: { _id: '$schoolId', count: { $sum: 1 } } },
      ]),
    ]);

    const classMap = new Map(classCounts.map((c) => [String(c._id), c.count]));
    const teacherMap = new Map(teacherCounts.map((t) => [String(t._id), t.count]));
    const studentMap = new Map(studentCounts.map((s) => [String(s._id), s.count]));

    const enriched = schools.map((school) => {
      const id = String(school._id);
      return {
        ...school,
        classCount: classMap.get(id) || 0,
        teacherCount: teacherMap.get(id) || 0,
        studentCount: studentMap.get(id) || 0,
      };
    });

    res.json({ schools: enriched });
  })
);

router.post(
  '/',
  requireAuth,
  requireAdmin,
  validateBody(createSchoolSchema),
  asyncHandler(async (req, res) => {
    const workRange = parseTimeRange(req.body.workStartTime, req.body.workEndTime);
    if (req.body.breakEnabled) {
      const br = parseTimeRange(req.body.breakStartTime, req.body.breakEndTime);
      if (br.startMin <= workRange.startMin || br.endMin >= workRange.endMin) {
        throw new ApiError(
          400,
          'Break window must sit inside school working hours.',
          'INVALID_BREAK_RANGE'
        );
      }
    }

    const uniqueDays = [...new Set(req.body.activeDays)].sort((a, b) => a - b);
    const school = await School.create({
      ...req.body,
      code: req.body.code.toUpperCase(),
      activeDays: uniqueDays,
    });

    res.status(201).json({
      school: {
        ...school.toObject(),
        classCount: 0,
        teacherCount: 0,
        studentCount: 0,
      },
    });
  })
);

router.patch(
  '/:id',
  requireAuth,
  requireAdmin,
  validateBody(updateSchoolSchema),
  asyncHandler(async (req, res) => {
    const id = assertObjectId(req.params.id, 'schoolId');
    const existing = await School.findById(id);
    if (!existing) {
      throw new ApiError(404, 'School not found.', 'SCHOOL_NOT_FOUND');
    }

    const nextStart = req.body.workStartTime ?? existing.workStartTime;
    const nextEnd = req.body.workEndTime ?? existing.workEndTime;
    const workRange = parseTimeRange(nextStart, nextEnd);

    const nextBreakEnabled =
      req.body.breakEnabled !== undefined ? req.body.breakEnabled : existing.breakEnabled;
    if (nextBreakEnabled) {
      const nextBreakStart = req.body.breakStartTime ?? existing.breakStartTime ?? '12:00';
      const nextBreakEnd = req.body.breakEndTime ?? existing.breakEndTime ?? '12:30';
      const br = parseTimeRange(nextBreakStart, nextBreakEnd);
      if (br.startMin <= workRange.startMin || br.endMin >= workRange.endMin) {
        throw new ApiError(
          400,
          'Break window must sit inside school working hours.',
          'INVALID_BREAK_RANGE'
        );
      }
    }

    const updates = { ...req.body };
    if (updates.code) {
      updates.code = updates.code.toUpperCase();
    }
    if (updates.activeDays) {
      updates.activeDays = [...new Set(updates.activeDays)].sort((a, b) => a - b);
    }

    Object.assign(existing, updates);
    await existing.save();

    res.json({ school: existing.toObject() });
  })
);

export default router;
