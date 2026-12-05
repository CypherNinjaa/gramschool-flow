import { Router } from 'express';
import { z } from 'zod';
import { School } from '../models/School.js';
import { ClassRoom } from '../models/ClassRoom.js';
import { User } from '../models/User.js';
import { Student } from '../models/Student.js';
import { ScheduleSlot } from '../models/ScheduleSlot.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertObjectId, objectIdSchema } from '../utils/objectId.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

const nullableObjectId = z.union([objectIdSchema, z.null()]);

const createClassSchema = z.object({
  schoolId: objectIdSchema,
  name: z.string().trim().min(1, 'Class name is required.'),
  section: z.string().trim().min(1).optional().default('A'),
  roomNumber: z.string().trim().optional().default(''),
  academicYear: z.string().trim().optional().default('2026-27'),
  classTeacherId: nullableObjectId.optional().default(null),
});

const updateClassSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    section: z.string().trim().min(1).optional(),
    roomNumber: z.string().trim().optional(),
    academicYear: z.string().trim().optional(),
    classTeacherId: nullableObjectId.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required to update.',
  });

const assignClassTeacherSchema = z.object({
  classTeacherId: nullableObjectId,
});

async function validateClassTeacher({ schoolId, classTeacherId, excludeClassId = null }) {
  if (!classTeacherId) {
    return null;
  }

  const teacher = await User.findById(classTeacherId).lean();
  if (!teacher || teacher.role !== 'teacher') {
    throw new ApiError(404, 'Selected teacher not found.', 'TEACHER_NOT_FOUND');
  }
  if (String(teacher.schoolId) !== String(schoolId)) {
    throw new ApiError(
      400,
      'Selected teacher does not belong to this school.',
      'SCHOOL_MISMATCH'
    );
  }
  if (teacher.status !== 'active') {
    throw new ApiError(
      409,
      `${teacher.fullName} is ${teacher.status} and cannot be assigned as a Class Teacher.`,
      'TEACHER_INACTIVE'
    );
  }

  const existingLead = await ClassRoom.findOne({
    schoolId,
    classTeacherId,
    ...(excludeClassId ? { _id: { $ne: excludeClassId } } : {}),
  }).lean();

  if (existingLead) {
    const classLabel = existingLead.section
      ? `${existingLead.name}-${existingLead.section}`
      : existingLead.name;
    throw new ApiError(
      409,
      `${teacher.fullName} is already the Class Teacher of ${classLabel}. One teacher can lead at most one class.`,
      'CLASS_TEACHER_ALREADY_ASSIGNED'
    );
  }

  return teacher._id;
}

async function enrichClasses(classes) {
  if (classes.length === 0) return [];
  const classIds = classes.map((c) => c._id);

  const [studentCounts, slotCounts] = await Promise.all([
    Student.aggregate([
      { $match: { classId: { $in: classIds }, status: 'active' } },
      { $group: { _id: '$classId', count: { $sum: 1 } } },
    ]),
    ScheduleSlot.aggregate([
      { $match: { classId: { $in: classIds } } },
      { $group: { _id: '$classId', count: { $sum: 1 } } },
    ]),
  ]);

  const studentMap = new Map(studentCounts.map((s) => [String(s._id), s.count]));
  const slotMap = new Map(slotCounts.map((s) => [String(s._id), s.count]));

  return classes.map((cls) => {
    const plain = typeof cls.toObject === 'function' ? cls.toObject() : cls;
    const id = String(plain._id);
    return {
      ...plain,
      studentCount: studentMap.get(id) || 0,
      scheduledPeriodsCount: slotMap.get(id) || 0,
    };
  });
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.user.role === 'student') {
      filter._id = req.user.classId;
    } else if (req.user.role === 'teacher') {
      filter.schoolId = req.user.schoolId;
    } else if (req.query.schoolId) {
      filter.schoolId = assertObjectId(String(req.query.schoolId), 'schoolId');
    }

    const classes = await ClassRoom.find(filter)
      .populate('classTeacherId', '_id fullName email employeeCode status')
      .sort({ name: 1, section: 1 })
      .lean();

    const enriched = await enrichClasses(classes);
    res.json({ classes: enriched });
  })
);

router.post(
  '/',
  requireAuth,
  requireAdmin,
  validateBody(createClassSchema),
  asyncHandler(async (req, res) => {
    const school = await School.findById(req.body.schoolId).lean();
    if (!school) {
      throw new ApiError(404, 'School not found.', 'SCHOOL_NOT_FOUND');
    }

    await validateClassTeacher({
      schoolId: req.body.schoolId,
      classTeacherId: req.body.classTeacherId,
    });

    const created = await ClassRoom.create({
      schoolId: req.body.schoolId,
      name: req.body.name,
      section: req.body.section,
      roomNumber: req.body.roomNumber,
      academicYear: req.body.academicYear,
      classTeacherId: req.body.classTeacherId || null,
    });

    const populated = await ClassRoom.findById(created._id)
      .populate('classTeacherId', '_id fullName email employeeCode status')
      .lean();
    const [enriched] = await enrichClasses([populated]);

    res.status(201).json({ classRoom: enriched });
  })
);

router.patch(
  '/:id',
  requireAuth,
  requireAdmin,
  validateBody(updateClassSchema),
  asyncHandler(async (req, res) => {
    const id = assertObjectId(req.params.id, 'classId');
    const classRoom = await ClassRoom.findById(id);
    if (!classRoom) {
      throw new ApiError(404, 'Class not found.', 'CLASS_NOT_FOUND');
    }

    if (req.body.classTeacherId !== undefined) {
      await validateClassTeacher({
        schoolId: classRoom.schoolId,
        classTeacherId: req.body.classTeacherId,
        excludeClassId: classRoom._id,
      });
    }

    Object.assign(classRoom, req.body);
    await classRoom.save();

    const populated = await ClassRoom.findById(classRoom._id)
      .populate('classTeacherId', '_id fullName email employeeCode status')
      .lean();
    const [enriched] = await enrichClasses([populated]);

    res.json({ classRoom: enriched });
  })
);

router.patch(
  '/:id/class-teacher',
  requireAuth,
  requireAdmin,
  validateBody(assignClassTeacherSchema),
  asyncHandler(async (req, res) => {
    const id = assertObjectId(req.params.id, 'classId');
    const classRoom = await ClassRoom.findById(id);
    if (!classRoom) {
      throw new ApiError(404, 'Class not found.', 'CLASS_NOT_FOUND');
    }

    await validateClassTeacher({
      schoolId: classRoom.schoolId,
      classTeacherId: req.body.classTeacherId,
      excludeClassId: classRoom._id,
    });

    classRoom.classTeacherId = req.body.classTeacherId || null;
    await classRoom.save();

    const populated = await ClassRoom.findById(classRoom._id)
      .populate('classTeacherId', '_id fullName email employeeCode status')
      .lean();
    const [enriched] = await enrichClasses([populated]);

    res.json({ classRoom: enriched });
  })
);

router.delete(
  '/:id',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = assertObjectId(req.params.id, 'classId');
    const classRoom = await ClassRoom.findById(id);
    if (!classRoom) {
      throw new ApiError(404, 'Class not found.', 'CLASS_NOT_FOUND');
    }

    await Promise.all([
      Student.deleteMany({ classId: classRoom._id }),
      ScheduleSlot.deleteMany({ classId: classRoom._id }),
      AttendanceRecord.deleteMany({ classId: classRoom._id }),
      ClassRoom.deleteOne({ _id: classRoom._id }),
    ]);

    res.json({ deleted: true, id: String(classRoom._id) });
  })
);

export default router;
