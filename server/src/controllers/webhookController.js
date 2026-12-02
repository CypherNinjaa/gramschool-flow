import { LessonPlan } from '../models/LessonPlan.js';
import { ReminderLog } from '../models/ReminderLog.js';
import { User } from '../models/User.js';
import { normalizeLessonDays } from '../utils/lessonNormalizer.js';
import { AppError } from '../utils/schemaHelpers.js';

/**
 * POST /api/webhooks/n8n/lesson-ready
 */
export async function handleLessonReady(req, res) {
  const {
    lessonPlanId,
    schoolId,
    classId,
    teacherId,
    weekStartDate,
    subject,
    curriculumUnit,
    days,
    n8nExecutionId,
  } = req.validated.body;

  const normalizedDays = normalizeLessonDays(days);
  let lesson;

  if (lessonPlanId) {
    lesson = await LessonPlan.findOneAndUpdate(
      { _id: lessonPlanId, schoolId },
      {
        $set: {
          subject,
          curriculumUnit: curriculumUnit || { en: '', hi: '' },
          days: normalizedDays,
          generatedBy: 'n8n-agent',
          n8nExecutionId: n8nExecutionId || '',
        },
      },
      { new: true }
    );
  }

  if (!lesson) {
    lesson = await LessonPlan.create({
      schoolId,
      classId,
      teacherId,
      weekStartDate,
      subject,
      curriculumUnit: curriculumUnit || { en: '', hi: '' },
      days: normalizedDays,
      status: 'scheduled',
      generatedBy: 'n8n-agent',
      n8nExecutionId: n8nExecutionId || '',
    });
  }

  const teacher = await User.findById(teacherId).lean();
  const notification = await ReminderLog.create({
    schoolId,
    teacherId,
    classId,
    type: 'lesson',
    channel: 'in_app',
    language: teacher?.preferredLanguage || 'hi',
    title: {
      en: `Lesson Plan Ready: ${subject.en}`,
      hi: `पाठ योजना तैयार: ${subject.hi}`,
    },
    message: {
      en: `Your 6-day bilingual lesson plan for ${subject.en} (week of ${weekStartDate}) is ready in your offline planner.`,
      hi: `${weekStartDate} सप्ताह के लिए ${subject.hi} की 6-दिवसीय द्विभाषी पाठ योजना तैयार हो गई है।`,
    },
    status: 'sent',
    metadata: {
      lessonPlanId: lesson._id,
      weekStartDate,
    },
    n8nExecutionId: n8nExecutionId || '',
    sentAt: new Date(),
  });

  res.status(200).json({ lesson, notification });
}

/**
 * POST /api/webhooks/n8n/attendance-report
 */
export async function handleAttendanceReport(req, res) {
  const { schoolId, teacherId, classId, digest, chronicAbsentees, n8nExecutionId } =
    req.validated.body;

  let recipientId = teacherId;
  let recipientLang = 'hi';

  if (!recipientId) {
    const headmaster =
      (await User.findOne({ schoolId, role: 'headmaster', isActive: true }).lean()) ||
      (await User.findOne({ schoolId, isActive: true }).lean());
    if (!headmaster) {
      throw new AppError(
        404,
        'No active user found for this school.',
        'इस विद्यालय के लिए कोई सक्रिय उपयोगकर्ता नहीं मिला।'
      );
    }
    recipientId = headmaster._id;
    recipientLang = headmaster.preferredLanguage || 'hi';
  }

  const absenteeCount = Array.isArray(chronicAbsentees) ? chronicAbsentees.length : 0;
  const notification = await ReminderLog.create({
    schoolId,
    teacherId: recipientId,
    classId: classId || null,
    type: 'attendance',
    channel: 'in_app',
    language: recipientLang,
    title: {
      en:
        absenteeCount > 0
          ? `Attendance Digest & ${absenteeCount} Absentee Alert(s)`
          : 'Weekly Attendance Digest',
      hi:
        absenteeCount > 0
          ? `उपस्थिति सारांश और ${absenteeCount} अनुपस्थिति चेतावनी`
          : 'साप्ताहिक उपस्थिति सारांश',
    },
    message: digest,
    status: 'sent',
    metadata: {
      chronicAbsentees: chronicAbsentees || [],
    },
    n8nExecutionId: n8nExecutionId || '',
    sentAt: new Date(),
  });

  res.status(200).json({
    notification,
    digest,
    chronicAbsentees: chronicAbsentees || [],
  });
}

/**
 * POST /api/webhooks/n8n/reminder-log
 */
export async function handleReminderLog(req, res) {
  const {
    schoolId,
    teacherId,
    classId,
    type,
    channel,
    language,
    title,
    message,
    status,
    n8nExecutionId,
  } = req.validated.body;

  const notification = await ReminderLog.create({
    schoolId,
    teacherId,
    classId: classId || null,
    type: type || 'feedback',
    channel: channel || 'in_app',
    language: language || 'hi',
    title: title || {
      en: 'Classroom Reminder',
      hi: 'कक्षा अनुस्मारक',
    },
    message,
    status: status || 'sent',
    n8nExecutionId: n8nExecutionId || '',
    sentAt: new Date(),
  });

  res.status(200).json({ notification });
}
