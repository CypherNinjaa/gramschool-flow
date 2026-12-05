import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Student } from '../models/Student.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validateBody } from '../middleware/validate.js';
import {
  buildAuthUser,
  buildStudentAuthUser,
  requireAuth,
  signAuthToken,
} from '../middleware/auth.js';

const router = Router();

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email or employee code is required.'),
  password: z.string().min(1, 'Password is required.'),
});

const updateProfileSchema = z
  .object({
    phone: z.string().trim().max(30).optional(),
    specialization: z.string().trim().max(80).optional(),
    guardianPhone: z.string().trim().max(30).optional(),
    dateOfBirth: z.string().trim().max(20).optional(),
    gender: z.enum(['male', 'female', 'other', '']).optional(),
    currentPassword: z.string().min(1).optional(),
    newPassword: z.string().min(6, 'New password must be at least 6 characters.').optional(),
  })
  .refine(
    (data) =>
      data.phone !== undefined ||
      data.specialization !== undefined ||
      data.guardianPhone !== undefined ||
      data.dateOfBirth !== undefined ||
      data.gender !== undefined ||
      (data.currentPassword !== undefined && data.newPassword !== undefined),
    { message: 'Provide profile fields or password details to update.' }
  );

router.post(
  '/login',
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const identifier = req.body.email.trim();
    const { password } = req.body;

    const user = await User.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { employeeCode: identifier.toUpperCase() },
      ],
    }).select('+passwordHash');

    if (user) {
      const passwordValid = await bcrypt.compare(password, user.passwordHash);
      if (!passwordValid) {
        throw new ApiError(401, 'Invalid email/ID or password.', 'INVALID_CREDENTIALS');
      }

      if (user.status === 'blocked') {
        throw new ApiError(
          403,
          'Your account has been blocked by the administrator.',
          'ACCOUNT_BLOCKED'
        );
      }

      if (user.status === 'deactivated') {
        throw new ApiError(
          403,
          'Your account has been deactivated by the administrator.',
          'ACCOUNT_DEACTIVATED'
        );
      }

      const token = signAuthToken(user, user.role);
      const safeUser = await buildAuthUser(user);
      return res.json({ token, user: safeUser });
    }

    // Fallback: authenticate Student by email or studentCode
    const student = await Student.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { studentCode: identifier.toUpperCase() },
      ],
    }).select('+passwordHash');

    if (!student || !student.passwordHash) {
      throw new ApiError(401, 'Invalid email/ID or password.', 'INVALID_CREDENTIALS');
    }

    const studentPassValid = await bcrypt.compare(password, student.passwordHash);
    if (!studentPassValid) {
      throw new ApiError(401, 'Invalid email/ID or password.', 'INVALID_CREDENTIALS');
    }

    if (student.status === 'graduated') {
      throw new ApiError(
        403,
        'Your student account has graduated (Alumni). Contact school administration.',
        'ACCOUNT_GRADUATED'
      );
    }

    if (student.status !== 'active') {
      throw new ApiError(
        403,
        'Your student account is currently inactive. Contact administrator.',
        'ACCOUNT_DEACTIVATED'
      );
    }

    const token = signAuthToken(student, 'student');
    const safeStudent = await buildStudentAuthUser(student);
    return res.json({ token, user: safeStudent });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.user.role === 'student') {
      const safeStudent = await buildStudentAuthUser(req.user);
      return res.json({ user: safeStudent });
    }
    const safeUser = await buildAuthUser(req.user);
    return res.json({ user: safeUser });
  })
);

router.patch(
  '/profile',
  requireAuth,
  validateBody(updateProfileSchema),
  asyncHandler(async (req, res) => {
    if (req.user.role === 'student') {
      const studentDoc = await Student.findById(req.user._id).select('+passwordHash');
      if (!studentDoc) {
        throw new ApiError(404, 'Student account not found.', 'USER_NOT_FOUND');
      }
      if (req.body.guardianPhone !== undefined) {
        studentDoc.guardianPhone = req.body.guardianPhone;
      }
      if (req.body.dateOfBirth !== undefined) {
        studentDoc.dateOfBirth = req.body.dateOfBirth;
      }
      if (req.body.gender !== undefined) {
        studentDoc.gender = req.body.gender;
      }
      if (req.body.newPassword) {
        if (!req.body.currentPassword) {
          throw new ApiError(
            400,
            'Current password is required to set a new password.',
            'CURRENT_PASSWORD_REQUIRED'
          );
        }
        const valid = await bcrypt.compare(req.body.currentPassword, studentDoc.passwordHash || '');
        if (!valid) {
          throw new ApiError(400, 'Current password is incorrect.', 'INVALID_CURRENT_PASSWORD');
        }
        studentDoc.passwordHash = await bcrypt.hash(req.body.newPassword, 10);
      }
      await studentDoc.save();
      const safeStudent = await buildStudentAuthUser(studentDoc);
      return res.json({ user: safeStudent });
    }

    const userDoc = await User.findById(req.user._id).select('+passwordHash');
    if (!userDoc) {
      throw new ApiError(404, 'User not found.', 'USER_NOT_FOUND');
    }

    if (req.body.phone !== undefined) {
      userDoc.phone = req.body.phone;
    }
    if (req.body.specialization !== undefined) {
      userDoc.specialization = req.body.specialization;
    }

    if (req.body.newPassword) {
      if (!req.body.currentPassword) {
        throw new ApiError(
          400,
          'Current password is required to set a new password.',
          'CURRENT_PASSWORD_REQUIRED'
        );
      }
      const valid = await bcrypt.compare(req.body.currentPassword, userDoc.passwordHash);
      if (!valid) {
        throw new ApiError(400, 'Current password is incorrect.', 'INVALID_CURRENT_PASSWORD');
      }
      userDoc.passwordHash = await bcrypt.hash(req.body.newPassword, 10);
    }

    await userDoc.save();
    const safeUser = await buildAuthUser(userDoc);
    res.json({ user: safeUser });
  })
);

export default router;
