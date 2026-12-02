import bcrypt from 'bcryptjs';
import { signAuthToken } from '../middleware/auth.js';
import { School } from '../models/School.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/schemaHelpers.js';

/**
 * POST /api/auth/register
 */
export async function register(req, res) {
  const { name, phone, password, role, schoolId, preferredLanguage } = req.validated.body;

  const existing = await User.findOne({ phone }).lean();
  if (existing) {
    throw new AppError(
      409,
      'A user with this phone number is already registered.',
      'इस फ़ोन नंबर से उपयोगकर्ता पहले से पंजीकृत है।'
    );
  }

  let resolvedSchool = null;
  if (schoolId) {
    resolvedSchool = await School.findById(schoolId).lean();
    if (!resolvedSchool) {
      throw new AppError(404, 'School not found.', 'विद्यालय नहीं मिला।');
    }
  } else {
    resolvedSchool = await School.findOne().sort({ createdAt: 1 }).lean();
    if (!resolvedSchool) {
      resolvedSchool = await School.create({
        name: { en: 'Prathmik Vidyalaya Rampur', hi: 'प्राथमिक विद्यालय रामपुर' },
        udiseCode: `091100${Date.now().toString().slice(-5)}`,
        village: 'Rampur',
        block: 'Sadar',
        district: 'Barabanki',
        state: 'Uttar Pradesh',
      });
    }
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    schoolId: resolvedSchool._id,
    name,
    phone,
    passwordHash,
    role: role || 'teacher',
    preferredLanguage: preferredLanguage || 'hi',
  });

  const token = signAuthToken(user);
  res.status(201).json({
    token,
    user: user.toSafeObject(),
  });
}

/**
 * POST /api/auth/login
 */
export async function login(req, res) {
  const { phone, password } = req.validated.body;

  const user = await User.findOne({ phone }).select('+passwordHash');
  if (!user || !user.isActive) {
    throw new AppError(
      401,
      'Invalid phone number or password.',
      'अमान्य फ़ोन नंबर या पासवर्ड।'
    );
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError(
      401,
      'Invalid phone number or password.',
      'अमान्य फ़ोन नंबर या पासवर्ड।'
    );
  }

  const token = signAuthToken(user);
  res.status(200).json({
    token,
    user: user.toSafeObject(),
  });
}

/**
 * GET /api/auth/me
 */
export async function getMe(req, res) {
  res.status(200).json({
    user: req.user.toSafeObject(),
  });
}

/**
 * PATCH /api/auth/language
 */
export async function updateLanguage(req, res) {
  const { preferredLanguage } = req.validated.body;
  req.user.preferredLanguage = preferredLanguage;
  await req.user.save();

  res.status(200).json({
    user: req.user.toSafeObject(),
  });
}
