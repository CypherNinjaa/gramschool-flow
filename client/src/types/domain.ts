export type Language = 'hi' | 'en';

export interface BilingualText {
  en: string;
  hi: string;
}

export interface BilingualList {
  en: string[];
  hi: string[];
}

export type BilingualValue =
  | BilingualText
  | BilingualList
  | string
  | string[]
  | undefined
  | null;

export type UserRole = 'teacher' | 'headmaster' | 'admin';

export interface User {
  _id: string;
  name: string;
  phone: string;
  role: UserRole;
  schoolId: string;
  assignedClassIds: string[];
  preferredLanguage: Language;
  telegramChatId?: string;
}

export interface School {
  _id: string;
  name: BilingualText;
  udiseCode: string;
  village: string;
  block: string;
  district: string;
  state: string;
}

export interface ClassSubject {
  en: string;
  hi: string;
}

export interface ClassRoom {
  _id: string;
  schoolId: string;
  name: BilingualText;
  grade: number;
  isMultiGrade: boolean;
  gradesCovered: number[];
  subjects: ClassSubject[];
  primaryTeacherId?: string;
}

export interface Student {
  _id: string;
  schoolId: string;
  classId: string;
  rollNo: number;
  name: string;
  guardianName: string;
  guardianPhone: string;
  preferredLanguage: Language;
  isActive?: boolean;
}

export type LessonStatus = 'draft' | 'scheduled' | 'in_progress' | 'completed';

export interface LessonDay {
  dayIndex?: number;
  dayNumber?: number;
  dayOfWeek?: string;
  dayName?: BilingualValue;
  dayLabel?: BilingualValue;
  date?: string;
  title?: BilingualValue;
  topic?: BilingualValue;
  objective?: BilingualValue;
  objectives?: BilingualValue;
  activity?: BilingualValue;
  activities?: BilingualValue;
  teachingAids?: BilingualValue | Array<BilingualText | string>;
  localAids?: BilingualValue | Array<BilingualText | string>;
  multiGradeNote?: BilingualValue;
  multiGradeTip?: BilingualValue;
  assessment?: BilingualValue;
  homework?: BilingualValue;
  durationMinutes?: number;
}

export interface LessonPlan {
  _id: string;
  schoolId: string;
  classId: string;
  teacherId: string;
  weekStartDate: string;
  subject: BilingualText;
  curriculumUnit?: BilingualText;
  focusNotes?: string;
  days: LessonDay[];
  status: LessonStatus;
  generatedBy?: 'n8n-agent' | 'template' | 'manual' | string;
  updatedAt?: string;
  createdAt?: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'half_day';

export interface AttendanceEntry {
  studentId: string;
  status: AttendanceStatus;
  note?: string;
}

export interface AttendanceSummary {
  present: number;
  absent: number;
  late: number;
  half_day?: number;
  halfDay?: number;
  total: number;
}

export interface AttendanceRecord {
  _id: string;
  schoolId?: string;
  classId: string;
  date: string; // YYYY-MM-DD
  entries: AttendanceEntry[];
  summary?: AttendanceSummary;
  clientMutationId?: string;
  deviceTimestamp?: string;
  updatedAt?: string;
}

export interface ChronicAbsentee {
  studentId: string;
  studentName: string;
  rollNo?: number;
  classId: string;
  className?: BilingualValue;
  consecutiveAbsences: number;
  guardianName?: string;
  guardianPhone?: string;
  lastPresentDate?: string;
}

export interface ClassAttendanceBreakdown {
  classId: string;
  className: BilingualValue;
  attendanceRate: number;
  presentCount: number;
  totalMarked: number;
  daysRecorded?: number;
}

export interface DailyAttendanceTrendPoint {
  date: string;
  label?: string;
  present: number;
  absent: number;
  late: number;
  half_day?: number;
  rate: number;
}

export interface AttendanceReport {
  summary: {
    averageRate: number;
    totalRecords: number;
    totalPresent: number;
    totalAbsent: number;
    totalLate: number;
    chronicCount: number;
  };
  classBreakdown: ClassAttendanceBreakdown[];
  dailyTrend?: DailyAttendanceTrendPoint[];
  chronicAbsentees: ChronicAbsentee[];
}

export type ComprehensionLevel = 'low' | 'medium' | 'high';

export interface FeedbackEntry {
  _id: string;
  schoolId?: string;
  classId: string;
  studentId?: string;
  lessonPlanId?: string;
  teacherId?: string;
  language: Language;
  engagementScore: number;
  comprehensionLevel: ComprehensionLevel;
  notes: string;
  tags?: string[];
  clientMutationId?: string;
  submittedAt?: string;
  createdAt?: string;
}

export interface NotificationItem {
  _id: string;
  schoolId?: string;
  teacherId?: string;
  classId?: string;
  type: 'feedback' | 'attendance' | 'lesson' | 'alert' | string;
  channel: 'in_app' | 'telegram' | 'email' | 'whatsapp' | string;
  language?: Language;
  message: BilingualValue;
  title?: BilingualValue;
  status: 'queued' | 'sent' | 'acknowledged' | 'completed' | string;
  sentAt?: string;
  acknowledgedAt?: string;
  createdAt?: string;
}

export type SyncEntity = 'attendance' | 'feedback' | 'lessonStatus';

export interface OutboxMutation {
  id?: number;
  clientMutationId: string;
  entity: SyncEntity;
  deviceTimestamp: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'failed';
  errorMessage?: string;
  retryCount: number;
}

export interface SyncBatchItemResult {
  clientMutationId: string;
  status: 'accepted' | 'duplicate' | 'conflict' | 'error';
  entityId?: string;
  message?: string;
  serverStatus?: string;
}

export interface SyncBatchResponse {
  batchId: string;
  serverTime: string;
  results: SyncBatchItemResult[];
}

export interface SyncConflict {
  id?: number;
  conflictKey: string;
  entity: string;
  entityId?: string;
  clientMutationId?: string;
  message: string;
  details?: Record<string, unknown>;
  detectedAt: string;
  resolved: boolean;
}

export interface BootstrapResponse {
  school: School | null;
  classes: ClassRoom[];
  students: Student[];
  lessons: LessonPlan[];
  attendance: AttendanceRecord[];
  feedback: FeedbackEntry[];
  notifications: NotificationItem[];
  serverTime: string;
}

export interface PullResponse {
  serverTime: string;
  lessons: LessonPlan[];
  attendance: AttendanceRecord[];
  feedback: FeedbackEntry[];
  notifications: NotificationItem[];
  syncConflicts: Array<{
    _id?: string;
    entity?: string;
    entityId?: string;
    clientMutationId?: string;
    message?: string;
    createdAt?: string;
    [key: string]: unknown;
  }>;
}

export interface AdminStaffUser {
  _id: string;
  name: string;
  phone: string;
  role: UserRole;
  schoolId: string;
  assignedClassIds: string[];
  preferredLanguage: Language;
  isActive: boolean;
  createdAt?: string;
}

export interface AdminClassSummary extends ClassRoom {
  studentCount: number;
}

export interface AdminSyncLogItem {
  _id: string;
  batchId: string;
  deviceId: string;
  mutationCount: number;
  acceptedCount: number;
  conflictCount: number;
  createdAt: string;
  userName?: string;
  userRole?: string;
}

export interface AdminOverview {
  school: School & { academicYear?: string };
  stats: {
    usersCount: number;
    activeUsersCount: number;
    classesCount: number;
    studentsCount: number;
    lessonsCount: number;
    attendanceRecordsCount: number;
    pendingRemindersCount: number;
    syncBatchesCount: number;
  };
  users: AdminStaffUser[];
  classes: AdminClassSummary[];
  recentSyncLogs: AdminSyncLogItem[];
}
