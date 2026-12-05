import { Router } from 'express';
import { z } from 'zod';
import { ClassRoom } from '../models/ClassRoom.js';
import { Student } from '../models/Student.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertObjectId, objectIdSchema } from '../utils/objectId.js';
import { addDaysLocal, assertValidDateString, getLocalDateString } from '../utils/time.js';
import { buildCsv } from '../utils/csv.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

const submitAttendanceSchema = z.object({
  classId: objectIdSchema,
  date: z.string().trim().min(10, 'Date in YYYY-MM-DD format is required.'),
  entries: z
    .array(
      z.object({
        studentId: objectIdSchema,
        status: z.enum(['present', 'absent', 'late']),
        note: z.string().trim().optional().default(''),
      })
    )
    .min(1, 'At least one student attendance entry is required.'),
});

function calcRate(present, late, total) {
  if (!total || total <= 0) return 0;
  return Math.round(((present + late) / total) * 1000) / 10;
}

function assertClassTeacherAccess(req, classRoom, actionVerb = 'access') {
  if (req.user.role === 'student') {
    throw new ApiError(
      403,
      'Students cannot access class registers. Use your Student Dashboard to view your attendance history.',
      'STUDENT_READ_ONLY'
    );
  }
  if (req.user.role === 'teacher') {
    const designatedId = classRoom.classTeacherId?._id || classRoom.classTeacherId;
    if (!designatedId || String(designatedId) !== String(req.user._id)) {
      throw new ApiError(
        403,
        `Only the designated Class Teacher can ${actionVerb} attendance for this class.`,
        'NOT_CLASS_TEACHER'
      );
    }
  }
}

router.get(
  '/compliance',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const date = req.query.date
      ? assertValidDateString(String(req.query.date), 'date')
      : getLocalDateString();

    const classFilter = {};
    if (req.query.schoolId) {
      classFilter.schoolId = assertObjectId(String(req.query.schoolId), 'schoolId');
    }

    const classes = await ClassRoom.find(classFilter)
      .populate('classTeacherId', '_id fullName email employeeCode status')
      .sort({ name: 1, section: 1 })
      .lean();

    const classIds = classes.map((c) => c._id);

    const [studentCounts, records] = await Promise.all([
      Student.aggregate([
        { $match: { classId: { $in: classIds }, status: 'active' } },
        { $group: { _id: '$classId', count: { $sum: 1 } } },
      ]),
      AttendanceRecord.find({ classId: { $in: classIds }, date })
        .populate('takenByTeacherId', '_id fullName email employeeCode role')
        .lean(),
    ]);

    const studentCountMap = new Map(studentCounts.map((s) => [String(s._id), s.count]));
    const recordMap = new Map(records.map((r) => [String(r.classId), r]));

    let submittedCount = 0;
    let pendingCount = 0;
    let unassignedCount = 0;
    let totalStudents = 0;
    let presentToday = 0;
    let absentToday = 0;
    let lateToday = 0;
    let recordedTotal = 0;

    const classRows = classes.map((cls) => {
      const cid = String(cls._id);
      const rosterCount = studentCountMap.get(cid) || 0;
      totalStudents += rosterCount;

      const record = recordMap.get(cid) || null;
      let status;
      if (record) {
        status = 'submitted';
        submittedCount += 1;
      } else if (!cls.classTeacherId) {
        status = 'unassigned';
        unassignedCount += 1;
      } else {
        status = 'pending';
        pendingCount += 1;
      }

      const presentCount = record?.summary?.present ?? 0;
      const absentCount = record?.summary?.absent ?? 0;
      const lateCount = record?.summary?.late ?? 0;
      const recordTotal = record?.summary?.total ?? 0;

      presentToday += presentCount;
      absentToday += absentCount;
      lateToday += lateCount;
      recordedTotal += recordTotal;

      return {
        classId: cls._id,
        className: cls.name,
        section: cls.section,
        roomNumber: cls.roomNumber,
        classTeacher: cls.classTeacherId || null,
        status,
        totalStudents: rosterCount,
        presentCount,
        absentCount,
        lateCount,
        attendanceRate: record ? calcRate(presentCount, lateCount, recordTotal) : 0,
        takenBy: record?.takenByTeacherId || null,
        submittedAt: record?.submittedAt || null,
      };
    });

    res.json({
      date,
      summary: {
        totalClasses: classes.length,
        submittedCount,
        pendingCount,
        unassignedCount,
        totalStudents,
        presentToday,
        absentToday,
        lateToday,
        attendanceRate: calcRate(presentToday, lateToday, recordedTotal),
      },
      classes: classRows,
    });
  })
);

router.get(
  '/summary',
  requireAuth,
  asyncHandler(async (req, res) => {
    const today = new Date();
    const to = req.query.to
      ? assertValidDateString(String(req.query.to), 'to')
      : getLocalDateString(today);
    const from = req.query.from
      ? assertValidDateString(String(req.query.from), 'from')
      : addDaysLocal(today, -6);

    if (from > to) {
      throw new ApiError(400, '"from" date cannot be after "to" date.', 'INVALID_DATE_RANGE');
    }

    const filter = { date: { $gte: from, $lte: to } };

    if (req.user.role === 'student') {
      throw new ApiError(403, 'Students cannot view school attendance summaries.', 'FORBIDDEN');
    }

    if (req.user.role === 'teacher') {
      const assignedClass = await ClassRoom.findOne({ classTeacherId: req.user._id }).lean();
      if (req.query.classId) {
        const reqClassId = assertObjectId(String(req.query.classId), 'classId');
        if (!assignedClass || String(assignedClass._id) !== reqClassId) {
          throw new ApiError(
            403,
            'Only the designated Class Teacher can view attendance summary for this class.',
            'NOT_CLASS_TEACHER'
          );
        }
      }
      if (!assignedClass) {
        return res.json({ from, to, daily: [], byClass: [] });
      }
      filter.classId = assignedClass._id;
    } else {
      if (req.query.schoolId) {
        filter.schoolId = assertObjectId(String(req.query.schoolId), 'schoolId');
      }
      if (req.query.classId) {
        filter.classId = assertObjectId(String(req.query.classId), 'classId');
      }
    }

    const records = await AttendanceRecord.find(filter)
      .populate('classId', '_id name section')
      .sort({ date: 1 })
      .lean();

    const dailyMap = new Map();
    const classMap = new Map();

    for (const rec of records) {
      const present = rec.summary?.present ?? 0;
      const absent = rec.summary?.absent ?? 0;
      const late = rec.summary?.late ?? 0;
      const total = rec.summary?.total ?? 0;

      const dEntry = dailyMap.get(rec.date) || {
        date: rec.date,
        present: 0,
        absent: 0,
        late: 0,
        total: 0,
      };
      dEntry.present += present;
      dEntry.absent += absent;
      dEntry.late += late;
      dEntry.total += total;
      dailyMap.set(rec.date, dEntry);

      const cid = String(rec.classId?._id || rec.classId);
      const cEntry = classMap.get(cid) || {
        classId: rec.classId?._id || rec.classId,
        className: rec.classId?.name || '',
        section: rec.classId?.section || '',
        daysRecorded: 0,
        present: 0,
        absent: 0,
        late: 0,
        total: 0,
      };
      cEntry.daysRecorded += 1;
      cEntry.present += present;
      cEntry.absent += absent;
      cEntry.late += late;
      cEntry.total += total;
      classMap.set(cid, cEntry);
    }

    const daily = [...dailyMap.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => ({
        ...d,
        rate: calcRate(d.present, d.late, d.total),
      }));

    const byClass = [...classMap.values()]
      .sort((a, b) => a.className.localeCompare(b.className) || a.section.localeCompare(b.section))
      .map((c) => ({
        ...c,
        rate: calcRate(c.present, c.late, c.total),
      }));

    res.json({ from, to, daily, byClass });
  })
);

router.get(
  '/export',
  requireAuth,
  asyncHandler(async (req, res) => {
    const filter = {};

    if (req.user.role === 'student') {
      throw new ApiError(403, 'Students cannot export class attendance sheets.', 'FORBIDDEN');
    }

    if (req.user.role === 'teacher') {
      const assignedClass = await ClassRoom.findOne({ classTeacherId: req.user._id }).lean();
      if (req.query.classId) {
        const reqClassId = assertObjectId(String(req.query.classId), 'classId');
        if (!assignedClass || String(assignedClass._id) !== reqClassId) {
          throw new ApiError(
            403,
            'Only the designated Class Teacher can export attendance for this class.',
            'NOT_CLASS_TEACHER'
          );
        }
      } else if (!assignedClass) {
        throw new ApiError(
          403,
          'Only a designated Class Teacher can export class attendance.',
          'NOT_CLASS_TEACHER'
        );
      }
      filter.classId = assignedClass._id;
    } else {
      if (req.query.schoolId) {
        filter.schoolId = assertObjectId(String(req.query.schoolId), 'schoolId');
      }
      if (req.query.classId) {
        filter.classId = assertObjectId(String(req.query.classId), 'classId');
      }
    }

    if (req.query.from || req.query.to) {
      filter.date = {};
      if (req.query.from) {
        filter.date.$gte = assertValidDateString(String(req.query.from), 'from');
      }
      if (req.query.to) {
        filter.date.$lte = assertValidDateString(String(req.query.to), 'to');
      }
    }

    const records = await AttendanceRecord.find(filter)
      .populate('classId', 'name section')
      .populate('takenByTeacherId', 'fullName employeeCode')
      .populate('entries.studentId', 'rollNumber fullName')
      .sort({ date: -1 })
      .lean();

    const headers = [
      'Date',
      'Class',
      'Section',
      'Roll Number',
      'Student Name',
      'Status',
      'Note',
      'Taken By',
    ];

    const rows = [];
    for (const rec of records) {
      const className = rec.classId?.name ?? '';
      const section = rec.classId?.section ?? '';
      const takenBy = rec.takenByTeacherId?.fullName ?? '';

      for (const entry of rec.entries || []) {
        rows.push([
          rec.date,
          className,
          section,
          entry.studentId?.rollNumber ?? '',
          entry.studentId?.fullName ?? '',
          entry.status,
          entry.note || '',
          takenBy,
        ]);
      }
    }

    const csv = buildCsv(headers, rows);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="attendance-export.csv"');
    res.status(200).send(csv);
  })
);

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.query.classId) {
      throw new ApiError(400, 'classId query parameter is required.', 'MISSING_CLASS_ID');
    }
    const classId = assertObjectId(String(req.query.classId), 'classId');
    const date = req.query.date
      ? assertValidDateString(String(req.query.date), 'date')
      : getLocalDateString();

    const classRoom = await ClassRoom.findById(classId)
      .populate('classTeacherId', '_id fullName email employeeCode status')
      .lean();

    if (!classRoom) {
      throw new ApiError(404, 'Class not found.', 'CLASS_NOT_FOUND');
    }

    assertClassTeacherAccess(req, classRoom, 'access');

    const [students, record] = await Promise.all([
      Student.find({ classId: classRoom._id, status: 'active' })
        .sort({ rollNumber: 1, fullName: 1 })
        .lean(),
      AttendanceRecord.findOne({ classId: classRoom._id, date })
        .populate('takenByTeacherId', '_id fullName email employeeCode role')
        .lean(),
    ]);

    res.json({
      classRoom,
      date,
      students,
      record: record || null,
    });
  })
);

router.post(
  '/',
  requireAuth,
  validateBody(submitAttendanceSchema),
  asyncHandler(async (req, res) => {
    const { classId, entries } = req.body;
    const date = assertValidDateString(req.body.date, 'date');

    const classRoom = await ClassRoom.findById(classId).lean();
    if (!classRoom) {
      throw new ApiError(404, 'Class not found.', 'CLASS_NOT_FOUND');
    }

    assertClassTeacherAccess(req, classRoom, 'take');

    // Deduplicate & verify every student belongs to this class
    const seen = new Set();
    const studentIds = [];
    for (const entry of entries) {
      if (seen.has(entry.studentId)) {
        throw new ApiError(
          400,
          'Duplicate student entry detected in attendance submission.',
          'DUPLICATE_STUDENT_ENTRY'
        );
      }
      seen.add(entry.studentId);
      studentIds.push(entry.studentId);
    }

    const validStudentCount = await Student.countDocuments({
      _id: { $in: studentIds },
      classId: classRoom._id,
    });

    if (validStudentCount !== studentIds.length) {
      throw new ApiError(
        400,
        'One or more students do not belong to the specified class.',
        'INVALID_STUDENTS'
      );
    }

    let present = 0;
    let absent = 0;
    let late = 0;
    for (const entry of entries) {
      if (entry.status === 'present') present += 1;
      else if (entry.status === 'absent') absent += 1;
      else if (entry.status === 'late') late += 1;
    }

    const summary = {
      total: entries.length,
      present,
      absent,
      late,
    };

    const record = await AttendanceRecord.findOneAndUpdate(
      { classId: classRoom._id, date },
      {
        $set: {
          schoolId: classRoom.schoolId,
          classId: classRoom._id,
          date,
          takenByTeacherId: req.user._id,
          entries,
          summary,
          submittedAt: new Date(),
        },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    )
      .populate('takenByTeacherId', '_id fullName email employeeCode role')
      .lean();

    res.json({ record });
  })
);

export default router;
