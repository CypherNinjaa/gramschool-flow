import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/schemaHelpers.js';
import { isValidN8nSecret } from './verifyN8nSecret.js';

/**
 * Sign a JWT token for an authenticated GramSchool Flow user.
 * @param {import('mongoose').Document | Record<string, any>} user
 * @returns {string}
 */
export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      schoolId: String(user.schoolId),
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

/**
 * Verify a Bearer JWT token and load the corresponding active user.
 * @param {string} authHeader
 */
async function authenticateBearer(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError(
      401,
      'Authentication token required',
      'प्रमाणीकरण टोकन आवश्यक है'
    );
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError(
      401,
      'Authentication token required',
      'प्रमाणीकरण टोकन आवश्यक है'
    );
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw new AppError(
      401,
      'Invalid or expired authentication token',
      'अमान्य या समाप्त प्रमाणीकरण टोकन'
    );
  }

  const user = await User.findById(decoded.sub);
  if (!user || !user.isActive) {
    throw new AppError(
      401,
      'User account not found or inactive',
      'उपयोगकर्ता खाता नहीं मिला या निष्क्रिय है'
    );
  }

  return user;
}

/**
 * Express middleware requiring a valid JWT Bearer token.
 */
export async function requireAuth(req, _res, next) {
  try {
    req.user = await authenticateBearer(req.headers.authorization);
    req.authMode = 'jwt';
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Express middleware allowing either a valid JWT Bearer token OR a valid `x-n8n-secret` header.
 */
export async function requireAuthOrN8nSecret(req, _res, next) {
  try {
    if (isValidN8nSecret(req.headers['x-n8n-secret'])) {
      req.authMode = 'n8n-secret';
      req.user = null;
      return next();
    }
    req.user = await authenticateBearer(req.headers.authorization);
    req.authMode = 'jwt';
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Express middleware factory enforcing role-based access control (RBAC).
 * @param {...string} allowedRoles
 */
export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(
        new AppError(401, 'Authentication required', 'प्रमाणीकरण आवश्यक है')
      );
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          403,
          `Access denied for role '${req.user.role}'`,
          `भूमिका '${req.user.role}' के लिए अनुमति नहीं है`
        )
      );
    }
    return next();
  };
}
