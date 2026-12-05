import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { School } from '../models/School.js';
import { ClassRoom } from '../models/ClassRoom.js';
import { Student } from '../models/Student.js';
import { ScheduleSlot } from '../models/ScheduleSlot.js';
import { Subject } from '../models/Subject.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function signAuthToken(entity, explicitRole = null) {
  const role = explicitRole || entity.role || 'student';
  return jwt.sign(
    {
      sub: String(entity._id),
      role,
      schoolId: String(entity.schoolId),
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export async function buildStudentAuthUser(studentDoc) {
  const student = typeof studentDoc.toObject === 'function' ? studentDoc.toObject() : studentDoc;
  const [school, classRoom] = await Promise.all([
    School.findById(student.schoolId)
      .select('_id name code board academicSession workStartTime workEndTime defaultSlotMinutes breakEnabled breakLabel breakStartTime breakEndTime')
      .lean(),
    student.classId
      ? ClassRoom.findById(student.classId)
          .populate('classTeacherId', '_id fullName employeeCode email phone specialization')
          .select('_id name section roomNumber academicYear classTeacherId')
          .lean()
      : Promise.resolve(null),
  ]);

  return {
    _id: student._id,
    fullName: student.fullName,
    email: student.email || '',
    employeeCode: student.studentCode || `ROLL-${student.rollNumber}`,
    studentCode: student.studentCode || '',
    rollNumber: student.rollNumber,
    guardianName: student.guardianName || '',
    guardianPhone: student.guardianPhone || '',
    gender: student.gender || '',
    dateOfBirth: student.dateOfBirth || '',
    role: 'student',
    status: student.status === 'active' ? 'active' : 'deactivated',
    schoolId: student.schoolId,
    classId: student.classId,
    school: school || null,
    assignedClass: classRoom
      ? {
          _id: classRoom._id,
          name: classRoom.name,
          section: classRoom.section,
          roomNumber: classRoom.roomNumber,
          academicYear: classRoom.academicYear,
          classTeacher: classRoom.classTeacherId || null,
        }
      : null,
    subjectIds: [],
  };
}

export async function buildAuthUser(userDoc) {
  const user = typeof userDoc.toObject === 'function' ? userDoc.toObject() : userDoc;

  const [assignedClass, school, subjects, weeklySlots] = await Promise.all([
    ClassRoom.findOne({ classTeacherId: user._id })
      .select('_id name section roomNumber academicYear')
      .lean(),
    School.findById(user.schoolId)
      .select(
        '_id name code board academicSession workStartTime workEndTime defaultSlotMinutes breakEnabled breakLabel breakStartTime breakEndTime'
      )
      .lean(),
    user.subjectIds?.length
      ? Subject.find({ _id: { $in: user.subjectIds } })
          .select('_id name code colorToken weeklyTargetPeriods')
          .lean()
      : Promise.resolve([]),
    user.role === 'teacher'
      ? ScheduleSlot.find({ teacherId: user._id })
          .populate('classId', '_id name section roomNumber')
          .populate('subjectId', '_id name code colorToken')
          .sort({ dayOfWeek: 1, startMin: 1 })
          .lean()
      : Promise.resolve([]),
  ]);

  let assignedStudentCount = 0;
  if (assignedClass) {
    assignedStudentCount = await Student.countDocuments({
      classId: assignedClass._id,
      status: 'active',
    });
  }

  let weeklyMinutes = 0;
  const classesMap = new Map();
  for (const slot of weeklySlots) {
    weeklyMinutes += Math.max(0, (slot.endMin || 0) - (slot.startMin || 0));
    if (slot.classId?._id) {
      classesMap.set(String(slot.classId._id), {
        _id: slot.classId._id,
        name: slot.classId.name,
        section: slot.classId.section,
      });
    }
  }

  return {
    _id: user._id,
    fullName: user.fullName,
    email: user.email,
    employeeCode: user.employeeCode,
    role: user.role,
    status: user.status,
    schoolId: user.schoolId,
    school: school || null,
    phone: user.phone ?? '',
    specialization: user.specialization ?? '',
    subjectIds: subjects,
    assignedClass: assignedClass
      ? { ...assignedClass, studentCount: assignedStudentCount }
      : null,
    teachingStats: {
      weeklyPeriodsCount: weeklySlots.length,
      weeklyHours: Number((weeklyMinutes / 60).toFixed(1)),
      classesTaught: Array.from(classesMap.values()),
      weeklySlots,
    },
  };
}

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication required.', 'UNAUTHORIZED');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new ApiError(401, 'Authentication required.', 'UNAUTHORIZED');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new ApiError(401, 'Invalid or expired authentication token.', 'INVALID_TOKEN');
  }

  if (payload.role === 'student') {
    const student = await Student.findById(payload.sub).lean();
    if (!student) {
      throw new ApiError(401, 'Student account not found.', 'UNAUTHORIZED');
    }
    if (student.status === 'graduated') {
      throw new ApiError(
        403,
        'Your student account has graduated (Alumni). Contact school administration.',
        'ACCOUNT_GRADUATED'
      );
    }
    if (student.status !== 'active') {
      throw new ApiError(
        403,
        'Your student account is inactive. Contact school administrator.',
        'ACCOUNT_DEACTIVATED'
      );
    }
    req.user = {
      ...student,
      role: 'student',
      isStudentDoc: true,
    };
    return next();
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new ApiError(401, 'User account not found.', 'UNAUTHORIZED');
  }

  if (user.status === 'blocked') {
    throw new ApiError(
      403,
      'Your account has been blocked by the administrator.',
      'ACCOUNT_BLOCKED'
    );
  }

  if (user.status === 'deactivated') {
    throw new ApiError(
      403,
      'Your account has been deactivated by the administrator.',
      'ACCOUNT_DEACTIVATED'
    );
  }

  req.user = user;
  next();
});

export function requireAdmin(req, _res, next) {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required.', 'UNAUTHORIZED'));
  }
  if (req.user.role !== 'admin') {
    return next(
      new ApiError(403, 'Administrator privileges are required for this action.', 'FORBIDDEN')
    );
  }
  return next();
}

export function requireStaff(req, _res, next) {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required.', 'UNAUTHORIZED'));
  }
  if (req.user.role !== 'admin' && req.user.role !== 'teacher') {
    return next(
      new ApiError(403, 'Staff privileges are required for this action.', 'FORBIDDEN')
    );
  }
  return next();
}
