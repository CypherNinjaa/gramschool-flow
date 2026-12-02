import { ClassRoom } from '../models/ClassRoom.js';
import { Student } from '../models/Student.js';
import { AppError } from '../utils/schemaHelpers.js';

/**
 * GET /api/classes
 */
export async function listClasses(req, res) {
  const classes = await ClassRoom.find({
    schoolId: req.user.schoolId,
    isActive: true,
  })
    .sort({ grade: 1, 'name.en': 1 })
    .lean();

  res.status(200).json({ classes });
}

/**
 * POST /api/classes
 */
export async function createClass(req, res) {
  const { name, grade, isMultiGrade, gradesCovered, subjects, primaryTeacherId, section } =
    req.validated.body;

  const created = await ClassRoom.create({
    schoolId: req.user.schoolId,
    name,
    grade,
    isMultiGrade: Boolean(isMultiGrade),
    gradesCovered:
      Array.isArray(gradesCovered) && gradesCovered.length > 0 ? gradesCovered : [grade],
    subjects: subjects || [],
    primaryTeacherId: primaryTeacherId || req.user._id,
    section: section || 'A',
  });

  res.status(201).json({ class: created });
}

/**
 * GET /api/students?classId=...
 */
export async function listStudents(req, res) {
  const { classId } = req.validated.query;
  const filter = {
    schoolId: req.user.schoolId,
    isActive: true,
  };
  if (classId) {
    filter.classId = classId;
  }

  const students = await Student.find(filter).sort({ classId: 1, rollNo: 1 }).lean();
  res.status(200).json({ students });
}

/**
 * POST /api/students
 */
export async function createStudent(req, res) {
  const { classId, rollNo, name, guardianName, guardianPhone, preferredLanguage, grade } =
    req.validated.body;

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

  const student = await Student.create({
    schoolId: req.user.schoolId,
    classId: classDoc._id,
    rollNo,
    name,
    guardianName: guardianName || '',
    guardianPhone: guardianPhone || '',
    preferredLanguage: preferredLanguage || 'hi',
    grade: grade ?? classDoc.grade,
  });

  res.status(201).json({ student });
}
