import {
  bootstrapUserWorkspace,
  processBatchMutations,
  pullDeltaUpdates,
} from '../services/syncService.js';

/**
 * GET /api/sync/bootstrap
 */
export async function bootstrap(req, res) {
  const payload = await bootstrapUserWorkspace(req.user);
  res.status(200).json(payload);
}

/**
 * POST /api/sync/batch
 */
export async function batchSync(req, res) {
  const { deviceId, mutations } = req.validated.body;
  const result = await processBatchMutations({
    user: req.user,
    deviceId,
    mutations,
  });
  res.status(200).json(result);
}

/**
 * GET /api/sync/pull?since=ISO_TIMESTAMP
 */
export async function pullUpdates(req, res) {
  const { since } = req.validated.query;
  const deltas = await pullDeltaUpdates({
    user: req.user,
    since,
  });
  res.status(200).json(deltas);
}
