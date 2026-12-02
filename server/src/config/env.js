import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '..', '..');
const repoRoot = path.resolve(serverRoot, '..');

// Load server/.env first if present, then repo-root .env without overriding existing env vars
for (const candidate of [path.join(serverRoot, '.env'), path.join(repoRoot, '.env')]) {
  if (fs.existsSync(candidate)) {
    dotenv.config({ path: candidate, override: false });
  }
}

const optionalUrlOrEmpty = z
  .string()
  .trim()
  .optional()
  .default('')
  .refine((val) => val === '' || /^https?:\/\/.+/.test(val), {
    message: 'Must be empty or an http(s) URL',
  });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z
    .string()
    .trim()
    .min(1)
    .default('mongodb://127.0.0.1:27017/gramschool_flow'),
  JWT_SECRET: z
    .string()
    .min(8)
    .default('gramschool-dev-jwt-secret-change-in-prod'),
  JWT_EXPIRES_IN: z.string().trim().min(1).default('7d'),
  CLIENT_ORIGIN: z.string().trim().default('http://localhost:5173'),
  N8N_WEBHOOK_SECRET: z
    .string()
    .min(1)
    .default('gramschool-dev-n8n-secret-2026'),
  N8N_LESSON_WEBHOOK_URL: optionalUrlOrEmpty,
  N8N_ATTENDANCE_WEBHOOK_URL: optionalUrlOrEmpty,
  N8N_FEEDBACK_WEBHOOK_URL: optionalUrlOrEmpty,
  N8N_TIMEOUT_MS: z.coerce.number().int().min(500).max(15000).default(3500),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .optional(),
});

/**
 * Parse and validate environment variables using Zod.
 * @param {Record<string, string | undefined>} rawEnv
 */
export function parseEnv(rawEnv = process.env) {
  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  const data = parsed.data;
  return {
    ...data,
    LOG_LEVEL: data.LOG_LEVEL ?? (data.NODE_ENV === 'test' ? 'silent' : 'info'),
    CLIENT_ORIGINS: data.CLIENT_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  };
}

export const env = parseEnv(process.env);
