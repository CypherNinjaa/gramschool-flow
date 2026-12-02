import { v4 as uuidv4 } from 'uuid';
import {
  db,
  getDeviceId,
  getMetaValue,
  setMetaValue,
  upsertAttendanceLocal,
} from '../db/database';
import type {
  AttendanceEntry,
  AttendanceRecord,
  AttendanceSummary,
  ComprehensionLevel,
  FeedbackEntry,
  Language,
  LessonPlan,
  LessonStatus,
  OutboxMutation,
} from '../types/domain';
import { api, ApiError, isEffectivelyOnline, OfflineError } from './api';

const STATUS_RANK: Record<LessonStatus, number> = {
  draft: 0,
  scheduled: 1,
  in_progress: 2,
  completed: 3,
};

export function canAdvanceLessonStatus(
  current: LessonStatus,
  next: LessonStatus
): boolean {
  return STATUS_RANK[next] >= STATUS_RANK[current];
}

export function computeAttendanceSummary(entries: AttendanceEntry[]): AttendanceSummary {
  let present = 0;
  let absent = 0;
  let late = 0;
  let halfDay = 0;

  for (const entry of entries) {
    if (entry.status === 'present') present += 1;
    else if (entry.status === 'absent') absent += 1;
    else if (entry.status === 'late') late += 1;
    else if (entry.status === 'half_day') halfDay += 1;
  }

  return {
    present,
    absent,
    late,
    half_day: halfDay,
    halfDay,
    total: entries.length,
  };
}

export async function bootstrapWorkspace(): Promise<void> {
  if (!isEffectivelyOnline()) return;

  const data = await api.syncBootstrap();

  await db.transaction(
    'rw',
    [
      db.classes,
      db.students,
      db.lessons,
      db.attendance,
      db.feedback,
      db.notifications,
      db.meta,
    ],
    async () => {
      if (data.school) {
        await db.meta.put({ key: 'school', value: data.school });
      }
      if (Array.isArray(data.classes)) {
        await db.classes.clear();
        if (data.classes.length) await db.classes.bulkPut(data.classes);
      }
      if (Array.isArray(data.students)) {
        await db.students.clear();
        if (data.students.length) await db.students.bulkPut(data.students);
      }
      if (Array.isArray(data.lessons)) {
        await db.lessons.bulkPut(data.lessons);
      }
      if (Array.isArray(data.attendance)) {
        for (const rec of data.attendance) {
          await upsertAttendanceLocal(rec);
        }
      }
      if (Array.isArray(data.feedback)) {
        await db.feedback.bulkPut(data.feedback);
      }
      if (Array.isArray(data.notifications)) {
        await db.notifications.bulkPut(data.notifications);
      }
      if (data.serverTime) {
        await db.meta.put({ key: 'lastSyncedAt', value: data.serverTime });
      }
    }
  );
}

export async function enqueueAttendanceMutation(params: {
  classId: string;
  date: string;
  entries: AttendanceEntry[];
  schoolId?: string;
}): Promise<{ clientMutationId: string; synced: boolean }> {
  const clientMutationId = uuidv4();
  const deviceTimestamp = new Date().toISOString();
  const summary = computeAttendanceSummary(params.entries);

  const existing = await db.attendance
    .where('[classId+date]')
    .equals([params.classId, params.date])
    .first();

  const localRecord: AttendanceRecord = {
    _id: existing?._id || `local-att-${params.classId}-${params.date}`,
    schoolId: params.schoolId || existing?.schoolId,
    classId: params.classId,
    date: params.date,
    entries: params.entries,
    summary,
    clientMutationId,
    deviceTimestamp,
    updatedAt: deviceTimestamp,
  };

  await upsertAttendanceLocal(localRecord);

  const mutation: OutboxMutation = {
    clientMutationId,
    entity: 'attendance',
    deviceTimestamp,
    payload: {
      classId: params.classId,
      date: params.date,
      entries: params.entries,
      clientMutationId,
      deviceTimestamp,
    },
    status: 'pending',
    retryCount: 0,
  };

  await db.outbox.add(mutation);

  if (isEffectivelyOnline()) {
    const syncOutcome = await syncNow();
    return {
      clientMutationId,
      synced: syncOutcome.accepted > 0 && syncOutcome.failed === 0 && !syncOutcome.skippedOffline,
    };
  }

  return { clientMutationId, synced: false };
}

export async function enqueueFeedbackMutation(params: {
  classId: string;
  studentId?: string;
  lessonPlanId?: string;
  language: Language;
  engagementScore: number;
  comprehensionLevel: ComprehensionLevel;
  notes: string;
  tags?: string[];
  schoolId?: string;
  teacherId?: string;
}): Promise<{ clientMutationId: string; synced: boolean }> {
  const clientMutationId = uuidv4();
  const deviceTimestamp = new Date().toISOString();

  const localEntry: FeedbackEntry = {
    _id: `local-fb-${clientMutationId}`,
    schoolId: params.schoolId,
    classId: params.classId,
    studentId: params.studentId || undefined,
    lessonPlanId: params.lessonPlanId || undefined,
    teacherId: params.teacherId,
    language: params.language,
    engagementScore: params.engagementScore,
    comprehensionLevel: params.comprehensionLevel,
    notes: params.notes,
    tags: params.tags || [],
    clientMutationId,
    submittedAt: deviceTimestamp,
    createdAt: deviceTimestamp,
  };

  await db.feedback.put(localEntry);

  const payload: Record<string, unknown> = {
    classId: params.classId,
    language: params.language,
    engagementScore: params.engagementScore,
    comprehensionLevel: params.comprehensionLevel,
    notes: params.notes,
    tags: params.tags || [],
    clientMutationId,
  };
  if (params.studentId) payload.studentId = params.studentId;
  if (params.lessonPlanId) payload.lessonPlanId = params.lessonPlanId;

  await db.outbox.add({
    clientMutationId,
    entity: 'feedback',
    deviceTimestamp,
    payload,
    status: 'pending',
    retryCount: 0,
  });

  if (isEffectivelyOnline()) {
    const syncOutcome = await syncNow();
    return {
      clientMutationId,
      synced: syncOutcome.accepted > 0 && syncOutcome.failed === 0 && !syncOutcome.skippedOffline,
    };
  }

  return { clientMutationId, synced: false };
}

export async function enqueueLessonStatusMutation(params: {
  lesson: LessonPlan;
  nextStatus: LessonStatus;
}): Promise<{ ok: boolean; synced: boolean; monotonicBlocked?: boolean }> {
  if (!canAdvanceLessonStatus(params.lesson.status, params.nextStatus)) {
    return { ok: false, synced: false, monotonicBlocked: true };
  }

  const clientMutationId = uuidv4();
  const deviceTimestamp = new Date().toISOString();

  const updated: LessonPlan = {
    ...params.lesson,
    status: params.nextStatus,
    updatedAt: deviceTimestamp,
  };

  await db.lessons.put(updated);

  await db.outbox.add({
    clientMutationId,
    entity: 'lessonStatus',
    deviceTimestamp,
    payload: {
      lessonPlanId: params.lesson._id,
      lessonId: params.lesson._id,
      status: params.nextStatus,
    },
    status: 'pending',
    retryCount: 0,
  });

  if (isEffectivelyOnline()) {
    const syncOutcome = await syncNow();
    return {
      ok: true,
      synced: syncOutcome.accepted > 0 && syncOutcome.failed === 0 && !syncOutcome.skippedOffline,
    };
  }

  return { ok: true, synced: false };
}

export interface SyncRunResult {
  skippedOffline: boolean;
  accepted: number;
  duplicates: number;
  conflicts: number;
  failed: number;
  serverTime?: string;
  errorMessage?: string;
}

let activeSyncPromise: Promise<SyncRunResult> | null = null;

export function syncNow(): Promise<SyncRunResult> {
  if (activeSyncPromise) {
    return activeSyncPromise;
  }
  activeSyncPromise = executeSyncNow().finally(() => {
    activeSyncPromise = null;
  });
  return activeSyncPromise;
}

async function executeSyncNow(): Promise<SyncRunResult> {
  if (!isEffectivelyOnline()) {
    return {
      skippedOffline: true,
      accepted: 0,
      duplicates: 0,
      conflicts: 0,
      failed: 0,
    };
  }

  let accepted = 0;
  let duplicates = 0;
  let conflicts = 0;
  let failed = 0;
  let latestServerTime: string | undefined;

  const pendingItems = await db.outbox.orderBy('id').toArray();

  if (pendingItems.length > 0) {
    try {
      const batchResponse = await api.syncBatch({
        deviceId: getDeviceId(),
        mutations: pendingItems.map((item) => ({
          clientMutationId: item.clientMutationId,
          entity: item.entity,
          deviceTimestamp: item.deviceTimestamp,
          payload: item.payload,
        })),
      });

      latestServerTime = batchResponse.serverTime;

      const byMutationId = new Map(
        pendingItems.map((item) => [item.clientMutationId, item])
      );

      for (const res of batchResponse.results || []) {
        const outboxItem = byMutationId.get(res.clientMutationId);
        if (!outboxItem || outboxItem.id === undefined) continue;

        if (res.status === 'accepted') {
          accepted += 1;
          await db.outbox.delete(outboxItem.id);
          // Replace local temporary feedback ID with server ID if provided
          if (outboxItem.entity === 'feedback' && res.entityId) {
            const localId = `local-fb-${outboxItem.clientMutationId}`;
            const localRow = await db.feedback.get(localId);
            if (localRow) {
              await db.feedback.delete(localId);
              await db.feedback.put({ ...localRow, _id: res.entityId });
            }
          }
        } else if (res.status === 'duplicate') {
          duplicates += 1;
          await db.outbox.delete(outboxItem.id);
        } else if (res.status === 'conflict') {
          conflicts += 1;
          await db.outbox.delete(outboxItem.id);
          await db.syncConflicts.add({
            conflictKey: `${outboxItem.entity}:${res.clientMutationId}`,
            entity: outboxItem.entity,
            entityId: res.entityId,
            clientMutationId: res.clientMutationId,
            message: res.message || 'Conflict resolved on server',
            details: outboxItem.payload,
            detectedAt: batchResponse.serverTime || new Date().toISOString(),
            resolved: false,
          });
        } else {
          failed += 1;
          await db.outbox.update(outboxItem.id, {
            status: 'failed',
            retryCount: (outboxItem.retryCount || 0) + 1,
            errorMessage: res.message || 'Server rejected mutation',
          });
        }
      }
    } catch (err) {
      if (err instanceof OfflineError) {
        return {
          skippedOffline: true,
          accepted: 0,
          duplicates: 0,
          conflicts: 0,
          failed: 0,
        };
      }
      const message = err instanceof ApiError ? err.message : 'Batch sync failed';
      return {
        skippedOffline: false,
        accepted: 0,
        duplicates: 0,
        conflicts: 0,
        failed: pendingItems.length,
        errorMessage: message,
      };
    }
  }

  // Pull server deltas (new n8n lessons, attendance, reminders, conflicts)
  try {
    const lastSyncedAt = await getMetaValue<string>('lastSyncedAt');
    const pull = await api.syncPull(lastSyncedAt);
    latestServerTime = pull.serverTime || latestServerTime;

    await db.transaction(
      'rw',
      [db.lessons, db.attendance, db.feedback, db.notifications, db.syncConflicts, db.meta],
      async () => {
        if (Array.isArray(pull.lessons) && pull.lessons.length) {
          await db.lessons.bulkPut(pull.lessons);
        }
        if (Array.isArray(pull.attendance) && pull.attendance.length) {
          for (const rec of pull.attendance) {
            await upsertAttendanceLocal(rec);
          }
        }
        if (Array.isArray(pull.feedback) && pull.feedback.length) {
          // Remove any local temporary record that matches incoming clientMutationId
          for (const fb of pull.feedback) {
            if (fb.clientMutationId) {
              await db.feedback.delete(`local-fb-${fb.clientMutationId}`);
            }
          }
          await db.feedback.bulkPut(pull.feedback);
        }
        if (Array.isArray(pull.notifications) && pull.notifications.length) {
          await db.notifications.bulkPut(pull.notifications);
        }
        if (Array.isArray(pull.syncConflicts) && pull.syncConflicts.length) {
          for (const rawEntry of pull.syncConflicts) {
            const nestedConflicts = Array.isArray(
              (rawEntry as { conflicts?: unknown[] }).conflicts
            )
              ? ((rawEntry as { conflicts: Array<Record<string, unknown>> }).conflicts)
              : [rawEntry as Record<string, unknown>];

            const logTimestamp = String(
              (rawEntry as { syncedAt?: string }).syncedAt ||
                rawEntry.createdAt ||
                pull.serverTime ||
                new Date().toISOString()
            );

            for (let idx = 0; idx < nestedConflicts.length; idx += 1) {
              const c = nestedConflicts[idx];
              const key = String(
                c._id ||
                  c.clientMutationId ||
                  `${rawEntry._id || 'log'}-${idx}-${c.entity || 'sync'}`
              );
              const existing = await db.syncConflicts
                .where('conflictKey')
                .equals(key)
                .first();
              if (!existing) {
                await db.syncConflicts.add({
                  conflictKey: key,
                  entity: String(c.entity || rawEntry.entity || 'attendance'),
                  entityId: c.entityId ? String(c.entityId) : undefined,
                  clientMutationId: c.clientMutationId
                    ? String(c.clientMutationId)
                    : undefined,
                  message: String(
                    c.reason ||
                      c.message ||
                      rawEntry.message ||
                      'Server kept newer record during offline sync'
                  ),
                  details: c,
                  detectedAt: String(c.deviceTimestamp || logTimestamp),
                  resolved: false,
                });
              }
            }
          }
        }
        if (latestServerTime) {
          await setMetaValue('lastSyncedAt', latestServerTime);
        }
      }
    );
  } catch (err) {
    if (err instanceof OfflineError) {
      return {
        skippedOffline: true,
        accepted,
        duplicates,
        conflicts,
        failed,
        serverTime: latestServerTime,
      };
    }
    // Keep any already-accepted batch results intact
    const message = err instanceof ApiError ? err.message : 'Pull sync failed';
    return {
      skippedOffline: false,
      accepted,
      duplicates,
      conflicts,
      failed,
      serverTime: latestServerTime,
      errorMessage: message,
    };
  }

  return {
    skippedOffline: false,
    accepted,
    duplicates,
    conflicts,
    failed,
    serverTime: latestServerTime,
  };
}
