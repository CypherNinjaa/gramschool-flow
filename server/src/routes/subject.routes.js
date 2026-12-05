import { Router } from 'express';
import { z } from 'zod';
import { School } from '../models/School.js';
import { Subject } from '../models/Subject.js';
import { ScheduleSlot } from '../models/ScheduleSlot.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertObjectId, objectIdSchema } from '../utils/objectId.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

const colorTokenEnum = z.enum(['cobalt', 'teal', 'plum', 'ochre', 'forest', 'coral']);

const createSubjectSchema = z.object({
  schoolId: objectIdSchema,
  name: z.string().trim().min(1, 'Subject name is required.'),
  code: z.string().trim().min(1, 'Subject code is required.'),
  colorToken: colorTokenEnum.optional().default('cobalt'),
  weeklyTargetPeriods: z.coerce.number().int().min(1).max(35).optional().default(5),
});

const updateSubjectSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    code: z.string().trim().min(1).optional(),
    colorToken: colorTokenEnum.optional(),
    weeklyTargetPeriods: z.coerce.number().int().min(1).max(35).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required to update.',
  });

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.user.role === 'teacher') {
      filter.schoolId = req.user.schoolId;
    } else if (req.query.schoolId) {
      filter.schoolId = assertObjectId(String(req.query.schoolId), 'schoolId');
    }

    const subjects = await Subject.find(filter).sort({ name: 1 }).lean();
    res.json({ subjects });
  })
);

router.post(
  '/',
  requireAuth,
  requireAdmin,
  validateBody(createSubjectSchema),
  asyncHandler(async (req, res) => {
    const school = await School.findById(req.body.schoolId).lean();
    if (!school) {
      throw new ApiError(404, 'School not found.', 'SCHOOL_NOT_FOUND');
    }

    const subject = await Subject.create({
      ...req.body,
      code: req.body.code.toUpperCase(),
    });

    res.status(201).json({ subject: subject.toObject() });
  })
);

router.patch(
  '/:id',
  requireAuth,
  requireAdmin,
  validateBody(updateSubjectSchema),
  asyncHandler(async (req, res) => {
    const id = assertObjectId(req.params.id, 'subjectId');
    const subject = await Subject.findById(id);
    if (!subject) {
      throw new ApiError(404, 'Subject not found.', 'SUBJECT_NOT_FOUND');
    }

    const updates = { ...req.body };
    if (updates.code) {
      updates.code = updates.code.toUpperCase();
    }

    Object.assign(subject, updates);
    await subject.save();

    res.json({ subject: subject.toObject() });
  })
);

router.delete(
  '/:id',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = assertObjectId(req.params.id, 'subjectId');
    const subject = await Subject.findById(id);
    if (!subject) {
      throw new ApiError(404, 'Subject not found.', 'SUBJECT_NOT_FOUND');
    }

    await Promise.all([
      ScheduleSlot.deleteMany({ subjectId: subject._id }),
      User.updateMany({ subjectIds: subject._id }, { $pull: { subjectIds: subject._id } }),
      Subject.deleteOne({ _id: subject._id }),
    ]);

    res.json({ deleted: true, id: String(subject._id) });
  })
);

export default router;
