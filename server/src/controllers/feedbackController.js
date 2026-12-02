import { ClassRoom } from '../models/ClassRoom.js';
import { FeedbackEntry } from '../models/FeedbackEntry.js';
import { LessonPlan } from '../models/LessonPlan.js';
import { User } from '../models/User.js';
import { shiftIstDate } from '../utils/dateHelpers.js';
import { AppError } from '../utils/schemaHelpers.js';

/**
 * GET /api/feedback?classId=...&lessonPlanId=...
 */
export async function listFeedback(req, res) {
  const { classId, lessonPlanId, studentId } = req.validated.query;
  const filter = { schoolId: req.user.schoolId };

  if (classId) filter.classId = classId;
  if (lessonPlanId) filter.lessonPlanId = lessonPlanId;
  if (studentId) filter.studentId = studentId;

  const feedback = await FeedbackEntry.find(filter)
    .sort({ submittedAt: -1 })
    .limit(150)
    .lean();

  res.status(200).json({ feedback });
}

/**
 * POST /api/feedback
 */
export async function createFeedback(req, res) {
  const {
    classId,
    studentId,
    lessonPlanId,
    language,
    engagementScore,
    comprehensionLevel,
    notes,
    tags,
    clientMutationId,
  } = req.validated.body;

  if (clientMutationId) {
    const existing = await FeedbackEntry.findOne({ clientMutationId }).lean();
    if (existing) {
      return res.status(200).json({ entry: existing, duplicate: true });
    }
  }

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

  const entryData = {
    schoolId: req.user.schoolId,
    classId: classDoc._id,
    studentId: studentId || null,
    lessonPlanId: lessonPlanId || null,
    teacherId: req.user._id,
    language: language || req.user.preferredLanguage || 'hi',
    engagementScore,
    comprehensionLevel,
    notes,
    tags: tags || [],
    submittedAt: new Date(),
  };

  if (clientMutationId) {
    entryData.clientMutationId = clientMutationId;
  }

  const entry = await FeedbackEntry.create(entryData);
  return res.status(201).json({ entry });
}

/**
 * GET /api/feedback/pending (JWT or x-n8n-secret)
 * Returns active/recent lesson plans that have not yet received teacher feedback.
 */
export async function getPendingFeedback(req, res) {
  const { schoolId } = req.validated.query;
  const lookbackDate = shiftIstDate(-21);

  const lessonFilter = {
    weekStartDate: { $gte: lookbackDate },
    status: { $in: ['scheduled', 'in_progress', 'completed'] },
  };

  if (req.authMode === 'jwt' && req.user) {
    lessonFilter.schoolId = req.user.schoolId;
  } else if (schoolId) {
    lessonFilter.schoolId = schoolId;
  }

  const recentLessons = await LessonPlan.find(lessonFilter)
    .sort({ weekStartDate: -1 })
    .limit(100)
    .lean();

  if (recentLessons.length === 0) {
    return res.status(200).json({ pending: [] });
  }

  const lessonIds = recentLessons.map((l) => l._id);
  const teacherIds = [...new Set(recentLessons.map((l) => String(l.teacherId)))];
  const classIds = [...new Set(recentLessons.map((l) => String(l.classId)))];

  const [submittedFeedback, teachers, classes] = await Promise.all([
    FeedbackEntry.find({ lessonPlanId: { $in: lessonIds } })
      .select('lessonPlanId')
      .lean(),
    User.find({ _id: { $in: teacherIds } })
      .select('name preferredLanguage telegramChatId schoolId')
      .lean(),
    ClassRoom.find({ _id: { $in: classIds } }).select('name').lean(),
  ]);

  const coveredLessonSet = new Set(submittedFeedback.map((f) => String(f.lessonPlanId)));
  const teacherMap = new Map(teachers.map((t) => [String(t._id), t]));
  const classMap = new Map(classes.map((c) => [String(c._id), c]));

  const pending = [];
  for (const lesson of recentLessons) {
    if (coveredLessonSet.has(String(lesson._id))) continue;
    const teacher = teacherMap.get(String(lesson.teacherId));
    const classDoc = classMap.get(String(lesson.classId));
    if (!teacher || !classDoc) continue;

    pending.push({
      schoolId: lesson.schoolId,
      teacherId: teacher._id,
      teacherName: teacher.name,
      preferredLanguage: teacher.preferredLanguage || 'hi',
      telegramChatId: teacher.telegramChatId || '',
      classId: classDoc._id,
      className: classDoc.name,
      lessonPlanId: lesson._id,
      weekStartDate: lesson.weekStartDate,
      subject: lesson.subject,
    });
  }

  return res.status(200).json({ pending });
}
