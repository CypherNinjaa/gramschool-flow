import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { School } from '../models/School.js';
import {
  promoteStudents,
  rolloverAcademicYear,
} from '../services/studentPromotionService.js';
import { ClassRoom } from '../models/ClassRoom.js';
import { Student } from '../models/Student.js';
import { Subject } from '../models/Subject.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { ScheduleSlot } from '../models/ScheduleSlot.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertObjectId, objectIdSchema } from '../utils/objectId.js';
import { requireAdmin, requireAuth, requireStaff } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

const createStudentSchema = z.object({
  schoolId: objectIdSchema.optional(),
  classId: objectIdSchema,
  rollNumber: z.string().trim().min(1, 'Roll number is required.'),
  studentCode: z.string().trim().optional(),
  email: z.string().trim().optional().default(''),
  password: z.string().min(6, 'Password must be at least 6 characters.').optional(),
  fullName: z.string().trim().min(2, 'Student full name is required.'),
  guardianName: z.string().trim().optional().default(''),
  guardianPhone: z.string().trim().optional().default(''),
  gender: z.enum(['male', 'female', 'other', '']).optional().default(''),
  dateOfBirth: z.string().trim().optional().default(''),
  status: z.enum(['active', 'inactive']).optional().default('active'),
});

const updateStudentSchema = z
  .object({
    classId: objectIdSchema.optional(),
    rollNumber: z.string().trim().min(1).optional(),
    studentCode: z.string().trim().min(1).optional(),
    email: z.string().trim().optional(),
    fullName: z.string().trim().min(2).optional(),
    guardianName: z.string().trim().optional(),
    guardianPhone: z.string().trim().optional(),
    gender: z.enum(['male', 'female', 'other', '']).optional(),
    dateOfBirth: z.string().trim().optional(),
    status: z.enum(['active', 'inactive']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required to update.',
  });

const resetStudentPasswordSchema = z.object({
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

const promoteStudentsSchema = z
  .object({
    schoolId: objectIdSchema,
    studentIds: z.array(objectIdSchema).min(1, 'Select at least one student.'),
    action: z.enum(['promote', 'graduate']),
    targetClassId: objectIdSchema.optional(),
    rollStrategy: z.enum(['keep_or_next', 'append_sequential']).optional().default('keep_or_next'),
    academicSession: z.string().trim().optional(),
    note: z.string().trim().max(200).optional().default(''),
  })
  .refine((data) => data.action === 'graduate' || Boolean(data.targetClassId), {
    message: 'Target class is required when promoting students.',
    path: ['targetClassId'],
  });

const rolloverSchema = z.object({
  schoolId: objectIdSchema,
  mappings: z
    .array(
      z
        .object({
          fromClassId: objectIdSchema,
          action: z.enum(['promote', 'graduate', 'skip']),
          targetClassId: objectIdSchema.optional(),
        })
        .refine((m) => m.action !== 'promote' || Boolean(m.targetClassId), {
          message: 'Target class is required for promote mappings.',
          path: ['targetClassId'],
        })
    )
    .min(1, 'Provide at least one class promotion mapping.'),
  excludeStudentIds: z.array(objectIdSchema).optional().default([]),
  advanceSession: z.boolean().optional().default(true),
  nextAcademicSession: z.string().trim().optional(),
  note: z.string().trim().max(200).optional().default('Academic Year Rollover'),
});

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildDefaultStudentCode(schoolCode, classRoom, rollNumber) {
  const prefix = (schoolCode || 'SCH').split('-')[0].slice(0, 4).toUpperCase();
  const gradeCompact = `${classRoom.name}${classRoom.section}`.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const rollClean = String(rollNumber).replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return `${prefix}-${gradeCompact}-${rollClean}`;
}

async function fetchStudentDashboardPayload(studentDoc) {
  const activeClassId = studentDoc.classId?._id || studentDoc.classId || null;
  const activeSchoolId = studentDoc.schoolId?._id || studentDoc.schoolId;

  const [attendanceDocs, classSchedule, subjects] = await Promise.all([
    AttendanceRecord.find({ 'entries.studentId': studentDoc._id })
      .populate('classId', '_id name section')
      .populate('takenByTeacherId', '_id fullName employeeCode')
      .sort({ date: -1 })
      .limit(180)
      .lean(),
    activeClassId
      ? ScheduleSlot.find({ classId: activeClassId })
          .populate('subjectId', '_id name code colorToken')
          .populate('teacherId', '_id fullName employeeCode specialization phone email')
          .populate('classId', '_id name section roomNumber')
          .sort({ dayOfWeek: 1, startMin: 1 })
          .lean()
      : Promise.resolve([]),
    Subject.find({ schoolId: activeSchoolId })
      .sort({ name: 1 })
      .lean(),
  ]);

  let presentDays = 0;
  let absentDays = 0;
  let lateDays = 0;
  const attendanceHistory = [];

  for (const rec of attendanceDocs) {
    const entry = (rec.entries || []).find(
      (e) => String(e.studentId) === String(studentDoc._id)
    );
    if (!entry) continue;
    if (entry.status === 'present') presentDays += 1;
    else if (entry.status === 'absent') absentDays += 1;
    else if (entry.status === 'late') lateDays += 1;

    attendanceHistory.push({
      date: rec.date,
      className: rec.classId ? `${rec.classId.name}-${rec.classId.section}` : '',
      status: entry.status,
      note: entry.note || '',
      takenBy: rec.takenByTeacherId?.fullName || 'Class Teacher',
      submittedAt: rec.submittedAt,
    });
  }

  const totalDays = attendanceHistory.length;
  const rate = totalDays > 0 ? Math.round(((presentDays + lateDays) / totalDays) * 100) : null;

  return {
    student: studentDoc,
    weeklyPeriodsCount: classSchedule.length,
    classSchedule,
    subjects,
    attendanceSummary: {
      totalDays,
      presentDays,
      absentDays,
      lateDays,
      rate,
    },
    attendanceHistory,
  };
}

router.get(
  '/me/dashboard',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.user.role !== 'student') {
      throw new ApiError(403, 'Student account required.', 'FORBIDDEN');
    }
    const student = await Student.findById(req.user._id)
      .populate({
        path: 'classId',
        select: '_id name section roomNumber academicYear classTeacherId',
        populate: {
          path: 'classTeacherId',
          select: '_id fullName employeeCode email phone specialization',
        },
      })
      .populate(
        'schoolId',
        '_id name code academicSession board workStartTime workEndTime defaultSlotMinutes breakEnabled breakLabel breakStartTime breakEndTime'
      )
      .lean();

    if (!student) {
      throw new ApiError(404, 'Student record not found.', 'STUDENT_NOT_FOUND');
    }

    const payload = await fetchStudentDashboardPayload(student);
    res.json(payload);
  })
);

router.get(
  '/',
  requireAuth,
  requireStaff,
  asyncHandler(async (req, res) => {
    const filter = {};

    if (req.user.role === 'teacher') {
      const assignedClass = await ClassRoom.findOne({ classTeacherId: req.user._id }).lean();
      if (req.query.classId) {
        const requestedClassId = assertObjectId(String(req.query.classId), 'classId');
        if (!assignedClass || String(assignedClass._id) !== requestedClassId) {
          throw new ApiError(
            403,
            'Only the designated Class Teacher can view students of this class.',
            'NOT_CLASS_TEACHER'
          );
        }
      }
      if (!assignedClass) {
        return res.json({ students: [] });
      }
      filter.classId = assignedClass._id;
    } else {
      if (req.query.schoolId) {
        filter.schoolId = assertObjectId(String(req.query.schoolId), 'schoolId');
      }
      if (req.query.classId) {
        filter.classId = assertObjectId(String(req.query.classId), 'classId');
      }
      if (req.query.status) {
        const status = String(req.query.status);
        if (!['active', 'graduated', 'inactive'].includes(status)) {
          throw new ApiError(400, 'Invalid student status filter.', 'INVALID_STATUS');
        }
        filter.status = status;
      }
    }

    if (req.query.search && String(req.query.search).trim()) {
      const rx = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
      filter.$or = [
        { fullName: rx },
        { rollNumber: rx },
        { studentCode: rx },
        { guardianName: rx },
        { guardianPhone: rx },
      ];
    }

    const students = await Student.find(filter)
      .populate('classId', '_id name section')
      .sort({ rollNumber: 1, fullName: 1 })
      .lean();

    res.json({ students });
  })
);

router.post(
  '/promote',
  requireAuth,
  requireAdmin,
  validateBody(promoteStudentsSchema),
  asyncHandler(async (req, res) => {
    const result = await promoteStudents({
      ...req.body,
      actorId: req.user._id,
    });
    res.json(result);
  })
);

router.post(
  '/rollover',
  requireAuth,
  requireAdmin,
  validateBody(rolloverSchema),
  asyncHandler(async (req, res) => {
    const result = await rolloverAcademicYear({
      ...req.body,
      actorId: req.user._id,
    });
    res.json(result);
  })
);

router.get(
  '/:id/profile',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = assertObjectId(req.params.id, 'studentId');
    const student = await Student.findById(id)
      .populate({
        path: 'classId',
        select: '_id name section roomNumber academicYear classTeacherId',
        populate: { path: 'classTeacherId', select: '_id fullName employeeCode email phone' },
      })
      .populate('schoolId', '_id name code academicSession board')
      .lean();

    if (!student) {
      throw new ApiError(404, 'Student not found.', 'STUDENT_NOT_FOUND');
    }

    if (req.user.role === 'student' && String(req.user._id) !== id) {
      throw new ApiError(403, 'You can only view your own student profile.', 'FORBIDDEN');
    }

    if (req.user.role === 'teacher') {
      const ctId = student.classId?.classTeacherId?._id || student.classId?.classTeacherId;
      if (!ctId || String(ctId) !== String(req.user._id)) {
        throw new ApiError(
          403,
          'Only the designated Class Teacher can inspect this student profile.',
          'NOT_CLASS_TEACHER'
        );
      }
    }

    const payload = await fetchStudentDashboardPayload(student);
    res.json(payload);
  })
);

router.post(
  '/',
  requireAuth,
  requireAdmin,
  validateBody(createStudentSchema),
  asyncHandler(async (req, res) => {
    const classRoom = await ClassRoom.findById(req.body.classId).lean();
    if (!classRoom) {
      throw new ApiError(404, 'Class not found.', 'CLASS_NOT_FOUND');
    }

    if (req.body.schoolId && String(req.body.schoolId) !== String(classRoom.schoolId)) {
      throw new ApiError(
        400,
        'Provided schoolId does not match the selected class.',
        'SCHOOL_MISMATCH'
      );
    }

    const schoolDoc = await School.findById(classRoom.schoolId).select('code').lean();
    const studentCode = (
      req.body.studentCode?.trim() ||
      buildDefaultStudentCode(schoolDoc?.code, classRoom, req.body.rollNumber)
    ).toUpperCase();
    const passwordHash = await bcrypt.hash(req.body.password || 'Student@123', 10);

    const { password: _rawPass, ...rest } = req.body;
    const created = await Student.create({
      ...rest,
      studentCode,
      email: (req.body.email || '').trim().toLowerCase(),
      passwordHash,
      schoolId: classRoom.schoolId,
      classId: classRoom._id,
    });

    const populated = await Student.findById(created._id)
      .populate('classId', '_id name section')
      .lean();

    res.status(201).json({ student: populated });
  })
);

router.patch(
  '/:id',
  requireAuth,
  requireAdmin,
  validateBody(updateStudentSchema),
  asyncHandler(async (req, res) => {
    const id = assertObjectId(req.params.id, 'studentId');
    const student = await Student.findById(id);
    if (!student) {
      throw new ApiError(404, 'Student not found.', 'STUDENT_NOT_FOUND');
    }

    const updates = { ...req.body };
    if (updates.studentCode) {
      updates.studentCode = updates.studentCode.trim().toUpperCase();
    }
    if (updates.email !== undefined) {
      updates.email = updates.email.trim().toLowerCase();
    }
    if (updates.classId && String(updates.classId) !== String(student.classId)) {
      const targetClass = await ClassRoom.findById(updates.classId).lean();
      if (!targetClass) {
        throw new ApiError(404, 'Target class not found.', 'CLASS_NOT_FOUND');
      }
      updates.schoolId = targetClass.schoolId;
    }

    Object.assign(student, updates);
    await student.save();

    const populated = await Student.findById(student._id)
      .populate('classId', '_id name section')
      .lean();

    res.json({ student: populated });
  })
);

router.patch(
  '/:id/reset-password',
  requireAuth,
  requireAdmin,
  validateBody(resetStudentPasswordSchema),
  asyncHandler(async (req, res) => {
    const id = assertObjectId(req.params.id, 'studentId');
    const student = await Student.findById(id);
    if (!student) {
      throw new ApiError(404, 'Student not found.', 'STUDENT_NOT_FOUND');
    }
    student.passwordHash = await bcrypt.hash(req.body.password, 10);
    await student.save();
    res.json({ message: 'Student password updated successfully.' });
  })
);

router.delete(
  '/:id',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = assertObjectId(req.params.id, 'studentId');
    const deleted = await Student.findByIdAndDelete(id).lean();
    if (!deleted) {
      throw new ApiError(404, 'Student not found.', 'STUDENT_NOT_FOUND');
    }

    res.json({ deleted: true, id: String(deleted._id) });
  })
);

export default router;
