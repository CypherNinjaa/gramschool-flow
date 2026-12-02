import { Router } from 'express';
import { z } from 'zod';
import { batchSync, bootstrap, pullUpdates } from '../controllers/syncController.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const batchSyncSchema = z.object({
  deviceId: z.string().trim().min(1),
  mutations: z
    .array(
      z.object({
        clientMutationId: z.string().trim().min(1),
        entity: z.enum(['attendance', 'feedback', 'lessonStatus']),
        deviceTimestamp: z.string().datetime().optional(),
        payload: z.record(z.any()),
      })
    )
    .max(200),
});

const pullQuerySchema = z.object({
  since: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'since must be a valid ISO timestamp'),
});

router.get('/bootstrap', requireAuth, asyncHandler(bootstrap));
router.post('/batch', requireAuth, validate({ body: batchSyncSchema }), asyncHandler(batchSync));
router.get('/pull', requireAuth, validate({ query: pullQuerySchema }), asyncHandler(pullUpdates));

export default router;
