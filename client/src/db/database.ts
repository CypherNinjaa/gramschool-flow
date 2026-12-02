import Dexie, { type Table } from 'dexie';
import { v4 as uuidv4 } from 'uuid';
import type {
  AttendanceRecord,
  ClassRoom,
  FeedbackEntry,
  LessonPlan,
  NotificationItem,
  OutboxMutation,
  School,
  Student,
  SyncConflict,
} from '../types/domain';

export interface MetaEntry {
  key: string;
  value: unknown;
}

class GramSchoolDatabase extends Dexie {
  classes!: Table<ClassRoom, string>;
  students!: Table<Student, string>;
  lessons!: Table<LessonPlan, string>;
  attendance!: Table<AttendanceRecord, string>;
  feedback!: Table<FeedbackEntry, string>;
  notifications!: Table<NotificationItem, string>;
  outbox!: Table<OutboxMutation, number>;
  syncConflicts!: Table<SyncConflict, number>;
  meta!: Table<MetaEntry, string>;

  constructor() {
    super('GramSchoolFlowDB');
    this.version(1).stores({
      classes: '_id, schoolId, grade',
      students: '_id, classId, rollNo, schoolId',
      lessons: '_id, classId, weekStartDate, status',
      attendance: '_id, [classId+date], classId, date, clientMutationId',
      feedback: '_id, classId, lessonPlanId, clientMutationId, submittedAt',
      notifications: '_id, status, type, sentAt',
      outbox: '++id, clientMutationId, entity, deviceTimestamp, status',
      syncConflicts: '++id, conflictKey, resolved, detectedAt',
      meta: 'key',
    });
  }
}

export const db = new GramSchoolDatabase();

const DEVICE_ID_STORAGE_KEY = 'gs_device_id';

export function getDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing) return existing;
    const created = `dev-${uuidv4()}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return `dev-ephemeral`;
  }
}

export async function getMetaValue<T>(key: string): Promise<T | undefined> {
  const row = await db.meta.get(key);
  return row?.value as T | undefined;
}

export async function setMetaValue<T>(key: string, value: T): Promise<void> {
  await db.meta.put({ key, value });
}

export async function getCachedSchool(): Promise<School | null> {
  const school = await getMetaValue<School | null>('school');
  return school ?? null;
}

export async function upsertAttendanceLocal(record: AttendanceRecord): Promise<void> {
  await db.transaction('rw', db.attendance, async () => {
    const existingForDay = await db.attendance
      .where('[classId+date]')
      .equals([record.classId, record.date])
      .toArray();

    for (const row of existingForDay) {
      if (row._id !== record._id) {
        await db.attendance.delete(row._id);
      }
    }
    await db.attendance.put(record);
  });
}

export async function clearWorkspaceData(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.classes,
      db.students,
      db.lessons,
      db.attendance,
      db.feedback,
      db.notifications,
      db.outbox,
      db.syncConflicts,
      db.meta,
    ],
    async () => {
      await Promise.all([
        db.classes.clear(),
        db.students.clear(),
        db.lessons.clear(),
        db.attendance.clear(),
        db.feedback.clear(),
        db.notifications.clear(),
        db.outbox.clear(),
        db.syncConflicts.clear(),
        db.meta.clear(),
      ]);
    }
  );
}
