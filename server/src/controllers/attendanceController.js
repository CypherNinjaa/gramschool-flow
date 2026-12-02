import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { ClassRoom } from '../models/ClassRoom.js';
import { School } from '../models/School.js';
import {
  createHeadmasterAbsenteeAlerts,
  detectChronicAbsentees,
} from '../services/absenteeismDetector.js';
import { triggerAttendanceWebhook } from '../services/n8nClient.js';
import { summarizeAttendanceEntries } from '../services/syncService.js';
import { shiftIstDate, toIstDateString } from '../utils/dateHelpers.js';
import { AppError } from '../utils/schemaHelpers.js';

/**
 * GET /api/attendance?classId=...&date=YYYY-MM-DD
 */
export async function getAttendance(req, res) {
  const { classId, date } = req.validated.query;
  const filter = { schoolId: req.user.schoolId };

  if (classId) filter.classId = classId;
  if (date) filter.date = date;

  if (date && classId) {
    const record = await AttendanceRecord.findOne(filter).lean();
    return res.status(200).json({ record: record || null });
  }

  const records = await AttendanceRecord.find(filter)
    .sort({ date: -1, updatedAt: -1 })
    .limit(120)
    .lean();

  return res.status(200).json({ records });
}

/**
 * POST /api/attendance
 */
export async function saveAttendance(req, res) {
  const { classId, date, entries, clientMutationId, deviceTimestamp } = req.validated.body;

  const classDoc = await ClassRoom.findOne({
    _id: classId,
    schoolId: req.user.schoolId,
  }).lean();

  if (!classDoc) {
    throw new AppError(
      404,
      'Classroom not found in your school.',
      'आपके विद्यालय में यह कक्षा नहीं मिली।'
    );
  }

  if (clientMutationId) {
    const existingByMutation = await AttendanceRecord.findOne({ clientMutationId }).lean();
    if (existingByMutation) {
      return res.status(200).json({
        record: existingByMutation,
        alertsTriggered: [],
        duplicate: true,
      });
    }
  }

  const summary = summarizeAttendanceEntries(entries);
  const now = new Date();
  const parsedDeviceTs = deviceTimestamp ? new Date(deviceTimestamp) : now;

  const updateFields = {
    schoolId: req.user.schoolId,
    classId: classDoc._id,
    markedBy: req.user._id,
    date,
    entries,
    summary,
    deviceTimestamp: parsedDeviceTs,
    syncedAt: now,
  };
  if (clientMutationId) {
    updateFields.clientMutationId = clientMutationId;
  }

  const record = await AttendanceRecord.findOneAndUpdate(
    { classId: classDoc._id, date },
    { $set: updateFields },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  const chronicAbsentees = await detectChronicAbsentees({
    schoolId: req.user.schoolId,
    classId: classDoc._id,
  });

  const alertsTriggered =
    chronicAbsentees.length > 0
      ? await createHeadmasterAbsenteeAlerts({
          schoolId: req.user.schoolId,
          classId: classDoc._id,
          chronicAbsentees,
          triggerDate: date,
        })
      : [];

  await triggerAttendanceWebhook({
    schoolId: String(req.user.schoolId),
    classId: String(classDoc._id),
    date,
    teacherId: String(req.user._id),
    summary,
    chronicAbsentees,
  });

  return res.status(200).json({
    record,
    alertsTriggered,
  });
}

/**
 * GET /api/attendance/report?schoolId=...&days=7
 */
export async function getAttendanceReport(req, res) {
  const { schoolId, days } = req.validated.query;
  let targetSchoolId;

  if (req.authMode === 'n8n-secret') {
    if (schoolId) {
      targetSchoolId = schoolId;
    } else {
      const defaultSchool = await School.findOne({}).sort({ createdAt: 1 }).lean();
      if (!defaultSchool) {
        return res.status(200).json({
          summary: {
            schoolId: null,
            days: days || 7,
            startDate: shiftIstDate(-((days || 7) - 1)),
            endDate: toIstDateString(),
            totalRecords: 0,
            present: 0,
            absent: 0,
            late: 0,
            halfDay: 0,
            totalMarks: 0,
            attendanceRate: 0,
            chronicAbsenteeCount: 0,
          },
          classBreakdown: [],
          chronicAbsentees: [],
        });
      }
      targetSchoolId = defaultSchool._id;
    }
  } else {
    targetSchoolId =
      req.user.role === 'admin' && schoolId ? schoolId : req.user.schoolId;

    if (schoolId && req.user.role !== 'admin' && String(schoolId) !== String(req.user.schoolId)) {
      throw new AppError(
        403,
        'You can only view attendance reports for your own school.',
        'आप केवल अपने विद्यालय की उपस्थिति रिपोर्ट देख सकते हैं।'
      );
    }
  }

  const windowDays = days || 7;
  const endDate = toIstDateString();
  const startDate = shiftIstDate(-(windowDays - 1));

  const [classes, records, chronicAbsentees] = await Promise.all([
    ClassRoom.find({ schoolId: targetSchoolId, isActive: true }).sort({ grade: 1 }).lean(),
    AttendanceRecord.find({
      schoolId: targetSchoolId,
      date: { $gte: startDate },
    })
      .sort({ date: -1 })
      .lean(),
    detectChronicAbsentees({ schoolId: targetSchoolId }),
  ]);

  const totals = {
    present: 0,
    absent: 0,
    late: 0,
    halfDay: 0,
    totalMarks: 0,
  };

  const perClassMap = new Map();
  for (const cls of classes) {
    perClassMap.set(String(cls._id), {
      classId: cls._id,
      className: cls.name,
      grade: cls.grade,
      isMultiGrade: cls.isMultiGrade,
      daysRecorded: 0,
      present: 0,
      absent: 0,
      late: 0,
      halfDay: 0,
      totalMarks: 0,
      attendanceRate: 0,
    });
  }

  for (const rec of records) {
    const s = rec.summary || summarizeAttendanceEntries(rec.entries || []);
    totals.present += s.present || 0;
    totals.absent += s.absent || 0;
    totals.late += s.late || 0;
    totals.halfDay += s.halfDay || 0;
    totals.totalMarks += s.total || 0;

    const key = String(rec.classId);
    const bucket = perClassMap.get(key);
    if (bucket) {
      bucket.daysRecorded += 1;
      bucket.present += s.present || 0;
      bucket.absent += s.absent || 0;
      bucket.late += s.late || 0;
      bucket.halfDay += s.halfDay || 0;
      bucket.totalMarks += s.total || 0;
    }
  }

  const classBreakdown = Array.from(perClassMap.values()).map((bucket) => ({
    ...bucket,
    attendanceRate:
      bucket.totalMarks > 0
        ? Math.round(((bucket.present + bucket.late + bucket.halfDay * 0.5) / bucket.totalMarks) * 100)
        : 0,
  }));

  const overallRate =
    totals.totalMarks > 0
      ? Math.round(((totals.present + totals.late + totals.halfDay * 0.5) / totals.totalMarks) * 100)
      : 0;

  return res.status(200).json({
    summary: {
      schoolId: targetSchoolId,
      days: windowDays,
      startDate,
      endDate,
      totalRecords: records.length,
      ...totals,
      attendanceRate: overallRate,
      chronicAbsenteeCount: chronicAbsentees.length,
    },
    classBreakdown,
    chronicAbsentees,
  });
}
