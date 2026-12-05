import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { School } from '../models/School.js';
import { Subject } from '../models/Subject.js';
import { User } from '../models/User.js';
import { ClassRoom } from '../models/ClassRoom.js';
import { ScheduleSlot } from '../models/ScheduleSlot.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertObjectId, objectIdSchema } from '../utils/objectId.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

const createTeacherSchema = z.object({
  schoolId: objectIdSchema,
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
  email: z.string().trim().email('Valid email address is required.'),
  employeeCode: z.string().trim().min(2, 'Employee code is required.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  phone: z.string().trim().optional().default(''),
  specialization: z.string().trim().optional().default(''),
  subjectIds: z.array(objectIdSchema).optional().default([]),
});

const updateTeacherSchema = z
  .object({
    fullName: z.string().trim().min(2).optional(),
    email: z.string().trim().email().optional(),
    employeeCode: z.string().trim().min(2).optional(),
    phone: z.string().trim().optional(),
    specialization: z.string().trim().optional(),
    subjectIds: z.array(objectIdSchema).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required to update.',
  });

const statusSchema = z.object({
  status: z.enum(['active', 'blocked', 'deactivated']),
});

const resetPasswordSchema = z.object({
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function enrichTeachers(teachers) {
  if (teachers.length === 0) return [];
  const teacherIds = teachers.map((t) => t._id);

  const [assignedClasses, workloadAgg] = await Promise.all([
    ClassRoom.find({ classTeacherId: { $in: teacherIds } })
      .select('_id name section roomNumber classTeacherId')
      .lean(),
    ScheduleSlot.aggregate([
      { $match: { teacherId: { $in: teacherIds } } },
      {
        $group: {
          _id: '$teacherId',
          weeklyPeriodsCount: { $sum: 1 },
          totalMinutes: { $sum: { $subtract: ['$endMin', '$startMin'] } },
        },
      },
    ]),
  ]);

  const classMap = new Map(
    assignedClasses.map((cls) => [
      String(cls.classTeacherId),
      { _id: cls._id, name: cls.name, section: cls.section, roomNumber: cls.roomNumber },
    ])
  );
  const workloadMap = new Map(workloadAgg.map((w) => [String(w._id), w]));

  return teachers.map((teacher) => {
    const plain = typeof teacher.toObject === 'function' ? teacher.toObject() : { ...teacher };
    delete plain.passwordHash;
    const id = String(plain._id);
    const workload = workloadMap.get(id);
    return {
      ...plain,
      assignedClass: classMap.get(id) || null,
      weeklyPeriodsCount: workload?.weeklyPeriodsCount || 0,
      weeklyHours: workload ? Math.round((workload.totalMinutes / 60) * 100) / 100 : 0,
    };
  });
}

router.get(
  '/',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const filter = { role: 'teacher' };

    if (req.query.schoolId) {
      filter.schoolId = assertObjectId(String(req.query.schoolId), 'schoolId');
    }
    if (req.query.status) {
      const status = String(req.query.status);
      if (!['active', 'blocked', 'deactivated'].includes(status)) {
        throw new ApiError(400, 'Invalid status filter.', 'INVALID_STATUS');
      }
      filter.status = status;
    }
    if (req.query.search && String(req.query.search).trim()) {
      const rx = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
      filter.$or = [
        { fullName: rx },
        { email: rx },
        { employeeCode: rx },
        { specialization: rx },
      ];
    }

    const teachers = await User.find(filter)
      .populate('subjectIds', '_id name code colorToken')
      .sort({ fullName: 1 })
      .lean();

    const enriched = await enrichTeachers(teachers);
    res.json({ teachers: enriched });
  })
);

router.post(
  '/',
  requireAuth,
  requireAdmin,
  validateBody(createTeacherSchema),
  asyncHandler(async (req, res) => {
    const school = await School.findById(req.body.schoolId).lean();
    if (!school) {
      throw new ApiError(404, 'School not found.', 'SCHOOL_NOT_FOUND');
    }

    const uniqueSubjectIds = [...new Set(req.body.subjectIds)];
    if (uniqueSubjectIds.length > 0) {
      const validSubjectsCount = await Subject.countDocuments({
        _id: { $in: uniqueSubjectIds },
        schoolId: req.body.schoolId,
      });
      if (validSubjectsCount !== uniqueSubjectIds.length) {
        throw new ApiError(
          400,
          'One or more selected subjects do not belong to the specified school.',
          'INVALID_SUBJECTS'
        );
      }
    }

    const passwordHash = await bcrypt.hash(req.body.password, 10);

    const created = await User.create({
      schoolId: req.body.schoolId,
      fullName: req.body.fullName,
      email: req.body.email.toLowerCase(),
      employeeCode: req.body.employeeCode.toUpperCase(),
      passwordHash,
      role: 'teacher',
      status: 'active',
      phone: req.body.phone,
      specialization: req.body.specialization,
      subjectIds: uniqueSubjectIds,
    });

    const populated = await User.findById(created._id)
      .populate('subjectIds', '_id name code colorToken')
      .lean();

    const [enriched] = await enrichTeachers([populated]);
    res.status(201).json({ teacher: enriched });
  })
);

router.patch(
  '/:id',
  requireAuth,
  requireAdmin,
  validateBody(updateTeacherSchema),
  asyncHandler(async (req, res) => {
    const id = assertObjectId(req.params.id, 'teacherId');
    const teacher = await User.findOne({ _id: id, role: 'teacher' });
    if (!teacher) {
      throw new ApiError(404, 'Teacher not found.', 'TEACHER_NOT_FOUND');
    }

    const updates = { ...req.body };
    if (updates.email) {
      updates.email = updates.email.toLowerCase();
    }
    if (updates.employeeCode) {
      updates.employeeCode = updates.employeeCode.toUpperCase();
    }
    if (updates.subjectIds) {
      const uniqueSubjectIds = [...new Set(updates.subjectIds)];
      if (uniqueSubjectIds.length > 0) {
        const count = await Subject.countDocuments({
          _id: { $in: uniqueSubjectIds },
          schoolId: teacher.schoolId,
        });
        if (count !== uniqueSubjectIds.length) {
          throw new ApiError(
            400,
            'One or more selected subjects do not belong to this school.',
            'INVALID_SUBJECTS'
          );
        }
      }
      updates.subjectIds = uniqueSubjectIds;
    }

    Object.assign(teacher, updates);
    await teacher.save();

    const populated = await User.findById(teacher._id)
      .populate('subjectIds', '_id name code colorToken')
      .lean();
    const [enriched] = await enrichTeachers([populated]);
    res.json({ teacher: enriched });
  })
);

router.patch(
  '/:id/status',
  requireAuth,
  requireAdmin,
  validateBody(statusSchema),
  asyncHandler(async (req, res) => {
    const id = assertObjectId(req.params.id, 'teacherId');
    if (String(req.user._id) === id) {
      throw new ApiError(400, 'You cannot change your own account status.', 'SELF_ACTION_FORBIDDEN');
    }

    const teacher = await User.findOne({ _id: id, role: 'teacher' });
    if (!teacher) {
      throw new ApiError(404, 'Teacher not found.', 'TEACHER_NOT_FOUND');
    }

    teacher.status = req.body.status;
    await teacher.save();

    const populated = await User.findById(teacher._id)
      .populate('subjectIds', '_id name code colorToken')
      .lean();
    const [enriched] = await enrichTeachers([populated]);
    res.json({ teacher: enriched });
  })
);

router.patch(
  '/:id/reset-password',
  requireAuth,
  requireAdmin,
  validateBody(resetPasswordSchema),
  asyncHandler(async (req, res) => {
    const id = assertObjectId(req.params.id, 'teacherId');
    const teacher = await User.findOne({ _id: id, role: 'teacher' });
    if (!teacher) {
      throw new ApiError(404, 'Teacher not found.', 'TEACHER_NOT_FOUND');
    }

    teacher.passwordHash = await bcrypt.hash(req.body.password, 10);
    await teacher.save();

    res.json({ message: 'Password updated successfully' });
  })
);

router.delete(
  '/:id',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = assertObjectId(req.params.id, 'teacherId');
    if (String(req.user._id) === id) {
      throw new ApiError(400, 'You cannot delete your own account.', 'SELF_DELETE_FORBIDDEN');
    }

    const target = await User.findById(id);
    if (!target) {
      throw new ApiError(404, 'Teacher not found.', 'TEACHER_NOT_FOUND');
    }
    if (target.role !== 'teacher') {
      throw new ApiError(403, 'Administrator accounts cannot be deleted here.', 'CANNOT_DELETE_ADMIN');
    }

    await Promise.all([
      ClassRoom.updateMany({ classTeacherId: target._id }, { $set: { classTeacherId: null } }),
      ScheduleSlot.deleteMany({ teacherId: target._id }),
      User.deleteOne({ _id: target._id }),
    ]);

    res.json({ deleted: true, id: String(target._id) });
  })
);

export default router;
