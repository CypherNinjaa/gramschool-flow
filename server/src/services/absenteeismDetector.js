import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { ClassRoom } from '../models/ClassRoom.js';
import { ReminderLog } from '../models/ReminderLog.js';
import { Student } from '../models/Student.js';
import { User } from '../models/User.js';

/**
 * Detect students with >= threshold consecutive recorded absent days (default 3).
 * Evaluates each class's recorded attendance days in reverse chronological order.
 * @param {{ schoolId: any, classId?: any, threshold?: number, lookbackLimit?: number }} params
 */
export async function detectChronicAbsentees({
  schoolId,
  classId = null,
  threshold = 3,
  lookbackLimit = 21,
}) {
  const classQuery = { schoolId, isActive: true };
  if (classId) {
    classQuery._id = classId;
  }

  const classes = await ClassRoom.find(classQuery).lean();
  if (classes.length === 0) {
    return [];
  }

  const classMap = new Map(classes.map((c) => [String(c._id), c]));
  const classIds = classes.map((c) => c._id);

  const [students, records] = await Promise.all([
    Student.find({ schoolId, classId: { $in: classIds }, isActive: true })
      .sort({ rollNo: 1 })
      .lean(),
    AttendanceRecord.find({ schoolId, classId: { $in: classIds } })
      .sort({ date: -1 })
      .limit(lookbackLimit * Math.max(classes.length, 1))
      .lean(),
  ]);

  // Group records per class sorted newest date first
  const recordsByClass = new Map();
  for (const rec of records) {
    const key = String(rec.classId);
    if (!recordsByClass.has(key)) recordsByClass.set(key, []);
    const list = recordsByClass.get(key);
    if (list.length < lookbackLimit) {
      list.push(rec);
    }
  }

  const chronicAbsentees = [];

  for (const student of students) {
    const cId = String(student.classId);
    const classRecords = recordsByClass.get(cId) || [];
    if (classRecords.length < threshold) continue;

    let consecutiveAbsentDays = 0;
    const absentDates = [];

    for (const record of classRecords) {
      const entry = (record.entries || []).find(
        (e) => String(e.studentId) === String(student._id)
      );
      if (!entry || entry.status !== 'absent') {
        break;
      }
      consecutiveAbsentDays += 1;
      absentDates.push(record.date);
    }

    if (consecutiveAbsentDays >= threshold) {
      const cls = classMap.get(cId);
      chronicAbsentees.push({
        studentId: student._id,
        studentName: student.name,
        rollNo: student.rollNo,
        guardianName: student.guardianName || '',
        guardianPhone: student.guardianPhone || '',
        classId: student.classId,
        className: cls?.name || { en: 'Class', hi: 'कक्षा' },
        consecutiveAbsentDays,
        absentDates: [...absentDates].reverse(),
        lastAbsentDate: absentDates[0],
      });
    }
  }

  chronicAbsentees.sort(
    (a, b) => b.consecutiveAbsentDays - a.consecutiveAbsentDays || a.rollNo - b.rollNo
  );

  return chronicAbsentees;
}

/**
 * Create or update bilingual Headmaster in-app alert(s) when chronic absenteeism (>= 3 days) is found.
 * @param {{ schoolId: any, classId?: any, chronicAbsentees: any[], triggerDate: string }} params
 */
export async function createHeadmasterAbsenteeAlerts({
  schoolId,
  classId = null,
  chronicAbsentees,
  triggerDate,
}) {
  if (!Array.isArray(chronicAbsentees) || chronicAbsentees.length === 0) {
    return [];
  }

  let recipients = await User.find({
    schoolId,
    role: 'headmaster',
    isActive: true,
  }).lean();

  if (recipients.length === 0) {
    recipients = await User.find({
      schoolId,
      role: { $in: ['admin', 'teacher'] },
      isActive: true,
    })
      .limit(1)
      .lean();
  }

  if (recipients.length === 0) {
    return [];
  }

  const namesSummary = chronicAbsentees
    .slice(0, 4)
    .map((s) => `${s.studentName} (${s.consecutiveAbsentDays}d)`)
    .join(', ');
  const extraCount = chronicAbsentees.length > 4 ? ` +${chronicAbsentees.length - 4}` : '';

  const namesSummaryHi = chronicAbsentees
    .slice(0, 4)
    .map((s) => `${s.studentName} (${s.consecutiveAbsentDays} दिन)`)
    .join(', ');
  const extraCountHi = chronicAbsentees.length > 4 ? ` +${chronicAbsentees.length - 4}` : '';

  const title = {
    en: `Chronic Absenteeism Alert (${chronicAbsentees.length} student${chronicAbsentees.length > 1 ? 's' : ''})`,
    hi: `लगातार अनुपस्थिति चेतावनी (${chronicAbsentees.length} छात्र)`,
  };

  const message = {
    en: `${chronicAbsentees.length} student(s) missed 3+ consecutive school days as of ${triggerDate}: ${namesSummary}${extraCount}. Please arrange a guardian follow-up call or home visit.`,
    hi: `${triggerDate} तक ${chronicAbsentees.length} छात्र लगातार 3 या अधिक दिन से अनुपस्थित हैं: ${namesSummaryHi}${extraCountHi}। कृपया अभिभावक से संपर्क या गृह-भेंट की व्यवस्था करें।`,
  };

  const createdAlerts = [];

  for (const recipient of recipients) {
    const existing = await ReminderLog.findOne({
      schoolId,
      teacherId: recipient._id,
      classId: classId || null,
      type: 'attendance',
      'metadata.triggerDate': triggerDate,
    });

    if (existing) {
      existing.title = title;
      existing.message = message;
      existing.metadata = {
        ...existing.metadata,
        triggerDate,
        chronicAbsentees,
      };
      existing.sentAt = new Date();
      await existing.save();
      createdAlerts.push(existing);
    } else {
      const created = await ReminderLog.create({
        schoolId,
        teacherId: recipient._id,
        classId: classId || null,
        type: 'attendance',
        channel: 'in_app',
        language: recipient.preferredLanguage || 'hi',
        title,
        message,
        status: 'sent',
        metadata: {
          triggerDate,
          chronicAbsentees,
        },
        sentAt: new Date(),
      });
      createdAlerts.push(created);
    }
  }

  return createdAlerts;
}
