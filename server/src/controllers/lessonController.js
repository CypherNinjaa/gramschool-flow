import { ClassRoom } from '../models/ClassRoom.js';
import { LESSON_STATUS_RANK, LessonPlan } from '../models/LessonPlan.js';
import { School } from '../models/School.js';
import { generateFallbackLessonPlan } from '../services/lessonFallbackGenerator.js';
import { triggerLessonGenerationWebhook } from '../services/n8nClient.js';
import { normalizeLessonDays } from '../utils/lessonNormalizer.js';
import { AppError } from '../utils/schemaHelpers.js';

/**
 * GET /api/lessons?classId=...&weekStartDate=YYYY-MM-DD
 */
export async function listLessons(req, res) {
  const { classId, weekStartDate, status } = req.validated.query;
  const filter = { schoolId: req.user.schoolId };

  if (classId) filter.classId = classId;
  if (weekStartDate) filter.weekStartDate = weekStartDate;
  if (status) filter.status = status;

  const lessons = await LessonPlan.find(filter)
    .sort({ weekStartDate: -1, createdAt: -1 })
    .lean();

  res.status(200).json({ lessons });
}

/**
 * POST /api/lessons/generate
 */
export async function generateLesson(req, res) {
  const { classId, weekStartDate, subject, curriculumUnit, focusNotes } = req.validated.body;

  const [classRoom, school] = await Promise.all([
    ClassRoom.findOne({ _id: classId, schoolId: req.user.schoolId }).lean(),
    School.findById(req.user.schoolId).lean(),
  ]);

  if (!classRoom) {
    throw new AppError(
      404,
      'Classroom not found in your school.',
      'आपके विद्यालय में यह कक्षा नहीं मिली।'
    );
  }

  const n8nResult = await triggerLessonGenerationWebhook({
    schoolId: String(req.user.schoolId),
    schoolName: school?.name || { en: 'GramSchool', hi: 'ग्रामस्कूल' },
    classId: String(classRoom._id),
    className: classRoom.name,
    grade: classRoom.grade,
    isMultiGrade: classRoom.isMultiGrade,
    gradesCovered: classRoom.gradesCovered,
    teacherId: String(req.user._id),
    preferredLanguage: req.user.preferredLanguage,
    weekStartDate,
    subject,
    curriculumUnit,
    focusNotes: focusNotes || '',
  });

  let lessonPayload;
  let source;

  if (n8nResult.ok) {
    source = 'n8n-agent';
    lessonPayload = {
      schoolId: req.user.schoolId,
      classId: classRoom._id,
      teacherId: req.user._id,
      weekStartDate,
      subject,
      curriculumUnit: curriculumUnit || { en: '', hi: '' },
      focusNotes: focusNotes || '',
      days: normalizeLessonDays(n8nResult.data.days),
      status: 'scheduled',
      generatedBy: 'n8n-agent',
      n8nExecutionId: String(n8nResult.data.n8nExecutionId || ''),
    };
  } else {
    source = 'template';
    const fallback = generateFallbackLessonPlan({
      classRoom,
      weekStartDate,
      subject,
      curriculumUnit,
      focusNotes,
    });
    lessonPayload = {
      schoolId: req.user.schoolId,
      classId: classRoom._id,
      teacherId: req.user._id,
      ...fallback,
      status: 'scheduled',
      generatedBy: 'template',
    };
  }

  const lesson = await LessonPlan.create(lessonPayload);

  res.status(201).json({
    lesson,
    source,
  });
}

/**
 * PATCH /api/lessons/:id/status
 */
export async function updateLessonStatus(req, res) {
  const { id } = req.validated.params;
  const { status: requestedStatus } = req.validated.body;

  const lesson = await LessonPlan.findOne({
    _id: id,
    schoolId: req.user.schoolId,
  });

  if (!lesson) {
    throw new AppError(404, 'Lesson plan not found.', 'पाठ योजना नहीं मिली।');
  }

  const currentRank = LESSON_STATUS_RANK[lesson.status] ?? 0;
  const nextRank = LESSON_STATUS_RANK[requestedStatus] ?? 0;

  if (nextRank < currentRank) {
    return res.status(409).json({
      error: `Monotonic guard: cannot downgrade lesson status from '${lesson.status}' to '${requestedStatus}'`,
      monotonicPreserved: true,
      currentStatus: lesson.status,
      requestedStatus,
      lesson,
      message: {
        en: `Lesson is already '${lesson.status}' and cannot be reverted to '${requestedStatus}'.`,
        hi: `पाठ योजना पहले से '${lesson.status}' स्थिति में है और इसे '${requestedStatus}' पर वापस नहीं किया जा सकता।`,
      },
    });
  }

  if (nextRank > currentRank) {
    lesson.status = requestedStatus;
    if (requestedStatus === 'completed' && !lesson.completedAt) {
      lesson.completedAt = new Date();
    }
    await lesson.save();
  }

  return res.status(200).json({ lesson });
}
