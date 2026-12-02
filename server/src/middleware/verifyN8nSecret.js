import crypto from 'node:crypto';
import { env } from '../config/env.js';

/**
 * Constant-time SHA-256 comparison for the shared n8n webhook secret header.
 * @param {string | string[] | undefined} headerValue
 * @returns {boolean}
 */
export function isValidN8nSecret(headerValue) {
  if (typeof headerValue !== 'string' || !headerValue) {
    return false;
  }
  const providedDigest = crypto.createHash('sha256').update(headerValue).digest();
  const expectedDigest = crypto.createHash('sha256').update(env.N8N_WEBHOOK_SECRET).digest();
  return crypto.timingSafeEqual(providedDigest, expectedDigest);
}

/**
 * Middleware requiring a valid `x-n8n-secret` header on n8n webhook callbacks.
 */
export function verifyN8nSecret(req, res, next) {
  const secret = req.headers['x-n8n-secret'];
  if (!isValidN8nSecret(secret)) {
    return res.status(401).json({
      error: 'Unauthorized webhook',
      message: {
        en: 'Invalid or missing x-n8n-secret header',
        hi: 'अमान्य या अनुपस्थित x-n8n-secret हेडर',
      },
    });
  }
  return next();
}
