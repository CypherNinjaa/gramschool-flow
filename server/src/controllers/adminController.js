import bcrypt from 'bcryptjs';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { ClassRoom } from '../models/ClassRoom.js';
import { LessonPlan } from '../models/LessonPlan.js';
import { ReminderLog } from '../models/ReminderLog.js';
import { School } from '../models/School.js';
import { Student } from '../models/Student.js';
import { SyncLog } from '../models/SyncLog.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/schemaHelpers.js';

/**
 * GET /api/admin/overview
 * Returns school profile, aggregate counts, staff list, classes with student counts, and recent sync audit logs.
 */
export async function getAdminOverview(req, res) {
  const schoolId = req.user.schoolId;

  const [
    school,
    users,
    classes,
    studentsByClassAgg,
    studentsCount,
    lessonsCount,
    attendanceRecordsCount,
    pendingRemindersCount,
    syncBatchesCount,
    recentSyncLogs,
  ] = await Promise.all([
    School.findById(schoolId).lean(),
    User.find({ schoolId })
      .select('name phone role schoolId assignedClassIds preferredLanguage isActive createdAt')
      .sort({ role: 1, name: 1 })
      .lean(),
    ClassRoom.find({ schoolId, isActive: true }).sort({ grade: 1, 'name.en': 1 }).lean(),
    Student.aggregate([
      { $match: { schoolId, isActive: true } },
      { $group: { _id: '$classId', count: { $sum: 1 } } },
    ]),
    Student.countDocuments({ schoolId, isActive: true }),
    LessonPlan.countDocuments({ schoolId }),
    AttendanceRecord.countDocuments({ schoolId }),
    ReminderLog.countDocuments({ schoolId, status: { $in: ['queued', 'sent'] } }),
    SyncLog.countDocuments({ schoolId }),
    SyncLog.find({ schoolId })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('userId', 'name role phone')
      .lean(),
  ]);

  const studentCountMap = new Map(
    studentsByClassAgg.map((row) => [String(row._id), row.count])
  );

  const classesWithCounts = classes.map((cls) => ({
    ...cls,
    studentCount: studentCountMap.get(String(cls._id)) || 0,
  }));

  const normalizedSyncLogs = recentSyncLogs.map((log) => ({
    _id: log._id,
    batchId: log.batchId,
    deviceId: log.deviceId,
    mutationCount: log.mutationCount,
    acceptedCount: log.acceptedCount,
    conflictCount: log.conflictCount,
    createdAt: log.createdAt,
    userName: log.userId && typeof log.userId === 'object' ? log.userId.name : '',
    userRole: log.userId && typeof log.userId === 'object' ? log.userId.role : '',
  }));

  res.status(200).json({
    school,
    stats: {
      usersCount: users.length,
      activeUsersCount: users.filter((u) => u.isActive).length,
      classesCount: classes.length,
      studentsCount,
      lessonsCount,
      attendanceRecordsCount,
      pendingRemindersCount,
      syncBatchesCount,
    },
    users,
    classes: classesWithCounts,
    recentSyncLogs: normalizedSyncLogs,
  });
}

/**
 * POST /api/admin/users
 * Create a teacher, headmaster, or admin inside the school.
 */
export async function createStaffUser(req, res) {
  const { name, phone, password, role, preferredLanguage, assignedClassIds } =
    req.validated.body;

  if (role === 'admin' && req.user.role !== 'admin') {
    throw new AppError(
      403,
      'Only an administrator can create another admin account.',
      'केवल प्रशासक ही नया एडमिन खाता बना सकते हैं।'
    );
  }

  const existing = await User.findOne({ phone }).lean();
  if (existing) {
    throw new AppError(
      409,
      'A staff account with this mobile number already exists.',
      'इस मोबाइल नंबर से स्टाफ़ खाता पहले से मौजूद है।'
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const created = await User.create({
    schoolId: req.user.schoolId,
    name,
    phone,
    passwordHash,
    role: role || 'teacher',
    preferredLanguage: preferredLanguage || 'hi',
    assignedClassIds: assignedClassIds || [],
    isActive: true,
  });

  res.status(201).json({
    user: {
      ...created.toSafeObject(),
      isActive: created.isActive,
    },
  });
}

/**
 * PATCH /api/admin/users/:id
 * Update active status, role, or assigned classes for a staff member in the school.
 */
export async function updateStaffUser(req, res) {
  const { id } = req.validated.params;
  const { isActive, role, assignedClassIds } = req.validated.body;

  const target = await User.findOne({
    _id: id,
    schoolId: req.user.schoolId,
  });

  if (!target) {
    throw new AppError(
      404,
      'Staff member not found in your school.',
      'आपके विद्यालय में यह स्टाफ़ सदस्य नहीं मिला।'
    );
  }

  if (String(target._id) === String(req.user._id) && isActive === false) {
    throw new AppError(
      400,
      'You cannot deactivate your own active session account.',
      'आप अपना स्वयं का सक्रिय खाता निष्क्रिय नहीं कर सकते।'
    );
  }

  if (role === 'admin' && req.user.role !== 'admin') {
    throw new AppError(
      403,
      'Only an administrator can assign the admin role.',
      'केवल प्रशासक ही एडमिन भूमिका दे सकते हैं।'
    );
  }

  if (typeof isActive === 'boolean') target.isActive = isActive;
  if (role) target.role = role;
  if (Array.isArray(assignedClassIds)) target.assignedClassIds = assignedClassIds;

  await target.save();

  res.status(200).json({
    user: {
      ...target.toSafeObject(),
      isActive: target.isActive,
    },
  });
}

/**
 * PATCH /api/admin/school
 * Update bilingual school profile metadata.
 */
export async function updateSchoolProfile(req, res) {
  const { name, village, block, district, state, academicYear } = req.validated.body;

  const school = await School.findById(req.user.schoolId);
  if (!school) {
    throw new AppError(404, 'School not found.', 'विद्यालय नहीं मिला।');
  }

  if (name) school.name = name;
  if (village !== undefined) school.village = village;
  if (block !== undefined) school.block = block;
  if (district !== undefined) school.district = district;
  if (state !== undefined) school.state = state;
  if (academicYear !== undefined) school.academicYear = academicYear;

  await school.save();

  res.status(200).json({ school });
}
