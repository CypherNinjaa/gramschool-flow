import { ClassRoom } from '../models/ClassRoom.js';
import { Subject } from '../models/Subject.js';
import { User } from '../models/User.js';
import { ScheduleSlot } from '../models/ScheduleSlot.js';
import { ApiError } from '../utils/apiError.js';
import { DAY_NAMES, parseTimeRange } from '../utils/time.js';

function formatClassName(classDoc) {
  if (!classDoc) return 'Unknown Class';
  return classDoc.section ? `${classDoc.name}-${classDoc.section}` : classDoc.name;
}

export async function validateScheduleCandidate({
  schoolId,
  classId,
  teacherId,
  subjectId,
  dayOfWeek,
  startTime,
  endTime,
  excludeId = null,
}) {
  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
    throw new ApiError(400, 'dayOfWeek must be an integer between 0 and 6.', 'INVALID_DAY');
  }

  const { startMin, endMin } = parseTimeRange(startTime, endTime);

  const [classRoom, teacher, subject] = await Promise.all([
    ClassRoom.findById(classId).lean(),
    User.findById(teacherId).lean(),
    Subject.findById(subjectId).lean(),
  ]);

  if (!classRoom) {
    throw new ApiError(404, 'Selected class not found.', 'CLASS_NOT_FOUND');
  }
  if (!subject) {
    throw new ApiError(404, 'Selected subject not found.', 'SUBJECT_NOT_FOUND');
  }
  if (!teacher || teacher.role !== 'teacher') {
    throw new ApiError(409, 'Selected user is not an active teacher.', 'TEACHER_INACTIVE');
  }
  if (teacher.status !== 'active') {
    throw new ApiError(
      409,
      `${teacher.fullName} is currently ${teacher.status} and cannot be scheduled.`,
      'TEACHER_INACTIVE'
    );
  }

  const resolvedSchoolId = schoolId || String(classRoom.schoolId);

  if (
    String(classRoom.schoolId) !== String(resolvedSchoolId) ||
    String(teacher.schoolId) !== String(resolvedSchoolId) ||
    String(subject.schoolId) !== String(resolvedSchoolId)
  ) {
    throw new ApiError(
      400,
      'Class, teacher, and subject must all belong to the same school.',
      'SCHOOL_MISMATCH'
    );
  }

  const excludeClause = excludeId ? { _id: { $ne: excludeId } } : {};

  // 1. Cross-class Teacher overlap check
  const teacherConflict = await ScheduleSlot.findOne({
    schoolId: resolvedSchoolId,
    dayOfWeek,
    teacherId,
    ...excludeClause,
    startMin: { $lt: endMin },
    endMin: { $gt: startMin },
  })
    .populate('classId', 'name section roomNumber')
    .populate('subjectId', 'name code')
    .populate('teacherId', 'fullName employeeCode')
    .lean();

  if (teacherConflict) {
    const cClassName = formatClassName(teacherConflict.classId);
    const cSubjectName = teacherConflict.subjectId?.name || 'another subject';
    const cTeacherName = teacherConflict.teacherId?.fullName || teacher.fullName;
    const dayName = DAY_NAMES[dayOfWeek];

    throw new ApiError(
      409,
      `${cTeacherName} is already teaching ${cClassName} (${cSubjectName}) on ${dayName} ${teacherConflict.startTime}-${teacherConflict.endTime}.`,
      'TEACHER_BUSY',
      {
        conflict: {
          slotId: teacherConflict._id,
          classId: teacherConflict.classId?._id || teacherConflict.classId,
          className: cClassName,
          subjectName: cSubjectName,
          teacherName: cTeacherName,
          dayOfWeek: teacherConflict.dayOfWeek,
          startTime: teacherConflict.startTime,
          endTime: teacherConflict.endTime,
        },
      }
    );
  }

  // 2. Intra-class overlap check
  const classConflict = await ScheduleSlot.findOne({
    schoolId: resolvedSchoolId,
    dayOfWeek,
    classId,
    ...excludeClause,
    startMin: { $lt: endMin },
    endMin: { $gt: startMin },
  })
    .populate('classId', 'name section roomNumber')
    .populate('subjectId', 'name code')
    .populate('teacherId', 'fullName employeeCode')
    .lean();

  if (classConflict) {
    const cClassName = formatClassName(classConflict.classId);
    const cSubjectName = classConflict.subjectId?.name || 'a subject';
    const cTeacherName = classConflict.teacherId?.fullName || 'another teacher';
    const dayName = DAY_NAMES[dayOfWeek];

    throw new ApiError(
      409,
      `${cClassName} already has ${cSubjectName} with ${cTeacherName} on ${dayName} ${classConflict.startTime}-${classConflict.endTime}.`,
      'CLASS_OCCUPIED',
      {
        conflict: {
          slotId: classConflict._id,
          classId: classConflict.classId?._id || classConflict.classId,
          className: cClassName,
          subjectName: cSubjectName,
          teacherName: cTeacherName,
          dayOfWeek: classConflict.dayOfWeek,
          startTime: classConflict.startTime,
          endTime: classConflict.endTime,
        },
      }
    );
  }

  return {
    schoolId: resolvedSchoolId,
    startMin,
    endMin,
    classRoom,
    teacher,
    subject,
  };
}
