import type {
  AdminOverview,
  AdminStaffUser,
  AttendanceEntry,
  AttendanceRecord,
  AttendanceReport,
  BilingualText,
  BootstrapResponse,
  ClassRoom,
  ComprehensionLevel,
  FeedbackEntry,
  Language,
  LessonPlan,
  LessonStatus,
  NotificationItem,
  OutboxMutation,
  PullResponse,
  School,
  Student,
  SyncBatchResponse,
  User,
  UserRole,
} from '../types/domain';

export const TOKEN_STORAGE_KEY = 'gs_jwt_token';
export const USER_STORAGE_KEY = 'gs_user_profile';
export const SIMULATED_OFFLINE_KEY = 'gs_simulated_offline';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';

export class ApiError extends Error {
  status: number;
  data?: unknown;

  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export class OfflineError extends Error {
  constructor(message = 'Device is currently offline') {
    super(message);
    this.name = 'OfflineError';
  }
}

export function isSimulatedOffline(): boolean {
  try {
    return localStorage.getItem(SIMULATED_OFFLINE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function isEffectivelyOnline(): boolean {
  const browserOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  return browserOnline && !isSimulatedOffline();
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveAuthSession(token: string, user: User): void {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage errors
  }
}

export function getSavedUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function clearAuthSession(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  { bypassOfflineGuard = false }: { bypassOfflineGuard?: boolean } = {}
): Promise<T> {
  if (!bypassOfflineGuard && !isEffectivelyOnline()) {
    throw new OfflineError();
  }

  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  const token = getAuthToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new OfflineError('Network request failed');
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const message =
      (payload && typeof payload === 'object' && 'message' in payload
        ? String((payload as { message?: string }).message)
        : '') || `Request failed (${response.status})`;
    throw new ApiError(response.status, message, payload);
  }

  return payload as T;
}

export const api = {
  // Auth
  login(body: { phone: string; password: string }) {
    return request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  register(body: {
    name: string;
    phone: string;
    password: string;
    role?: UserRole;
    preferredLanguage?: Language;
  }) {
    return request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  fetchMe() {
    return request<{ user: User }>('/api/auth/me');
  },

  updateLanguage(preferredLanguage: Language) {
    return request<{ user: User }>('/api/auth/language', {
      method: 'PATCH',
      body: JSON.stringify({ preferredLanguage }),
    });
  },

  // Master Data
  fetchClasses() {
    return request<{ classes: ClassRoom[] }>('/api/classes');
  },

  fetchStudents(classId?: string) {
    const query = classId ? `?classId=${encodeURIComponent(classId)}` : '';
    return request<{ students: Student[] }>(`/api/students${query}`);
  },

  // Lessons
  fetchLessons(params: { classId?: string; weekStartDate?: string } = {}) {
    const sp = new URLSearchParams();
    if (params.classId) sp.set('classId', params.classId);
    if (params.weekStartDate) sp.set('weekStartDate', params.weekStartDate);
    const qs = sp.toString();
    return request<{ lessons: LessonPlan[] }>(`/api/lessons${qs ? `?${qs}` : ''}`);
  },

  generateLesson(body: {
    classId: string;
    weekStartDate: string;
    subject: BilingualText;
    curriculumUnit: BilingualText;
    focusNotes?: string;
  }) {
    return request<{ lesson: LessonPlan; source: 'n8n-agent' | 'template' }>(
      '/api/lessons/generate',
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    );
  },

  updateLessonStatus(lessonId: string, status: LessonStatus) {
    return request<{ lesson: LessonPlan; monotonicPreserved?: boolean }>(
      `/api/lessons/${encodeURIComponent(lessonId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }
    );
  },

  // Attendance
  fetchAttendance(params: { classId?: string; date?: string }) {
    const sp = new URLSearchParams();
    if (params.classId) sp.set('classId', params.classId);
    if (params.date) sp.set('date', params.date);
    return request<{ record?: AttendanceRecord | null; records?: AttendanceRecord[] }>(
      `/api/attendance?${sp.toString()}`
    );
  },

  postAttendance(body: {
    classId: string;
    date: string;
    entries: AttendanceEntry[];
    clientMutationId?: string;
    deviceTimestamp?: string;
  }) {
    return request<{ record: AttendanceRecord; alertsTriggered?: number }>(
      '/api/attendance',
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    );
  },

  fetchAttendanceReport(params: { schoolId?: string; days?: number } = {}) {
    const sp = new URLSearchParams();
    if (params.schoolId) sp.set('schoolId', params.schoolId);
    if (params.days) sp.set('days', String(params.days));
    return request<AttendanceReport>(`/api/attendance/report?${sp.toString()}`);
  },

  // Feedback
  fetchFeedback(params: { classId?: string; lessonPlanId?: string } = {}) {
    const sp = new URLSearchParams();
    if (params.classId) sp.set('classId', params.classId);
    if (params.lessonPlanId) sp.set('lessonPlanId', params.lessonPlanId);
    const qs = sp.toString();
    return request<{ feedback: FeedbackEntry[] }>(`/api/feedback${qs ? `?${qs}` : ''}`);
  },

  postFeedback(body: {
    classId: string;
    studentId?: string;
    lessonPlanId?: string;
    language: Language;
    engagementScore: number;
    comprehensionLevel: ComprehensionLevel;
    notes: string;
    tags?: string[];
    clientMutationId?: string;
  }) {
    return request<{ entry: FeedbackEntry }>('/api/feedback', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  // Notifications
  fetchNotifications() {
    return request<{ notifications: NotificationItem[] }>('/api/notifications');
  },

  acknowledgeNotification(id: string) {
    return request<{ notification: NotificationItem }>(
      `/api/notifications/${encodeURIComponent(id)}/ack`,
      {
        method: 'PATCH',
      }
    );
  },

  // Offline Sync
  syncBootstrap() {
    return request<BootstrapResponse>('/api/sync/bootstrap');
  },

  syncBatch(body: {
    deviceId: string;
    mutations: Array<
      Pick<OutboxMutation, 'clientMutationId' | 'entity' | 'deviceTimestamp' | 'payload'>
    >;
  }) {
    return request<SyncBatchResponse>('/api/sync/batch', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  syncPull(since?: string) {
    const query = since ? `?since=${encodeURIComponent(since)}` : '';
    return request<PullResponse>(`/api/sync/pull${query}`);
  },

  // Admin Panel
  fetchAdminOverview() {
    return request<AdminOverview>('/api/admin/overview');
  },

  createAdminUser(body: {
    name: string;
    phone: string;
    password: string;
    role: UserRole;
    preferredLanguage: Language;
  }) {
    return request<{ user: AdminStaffUser }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  updateAdminUser(
    id: string,
    body: { isActive?: boolean; role?: UserRole; assignedClassIds?: string[] }
  ) {
    return request<{ user: AdminStaffUser }>(
      `/api/admin/users/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      }
    );
  },

  updateAdminSchool(body: {
    name?: BilingualText;
    village?: string;
    block?: string;
    district?: string;
    state?: string;
    academicYear?: string;
  }) {
    return request<{ school: School & { academicYear?: string } }>('/api/admin/school', {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  createClass(body: {
    name: BilingualText;
    grade: number;
    isMultiGrade: boolean;
    gradesCovered?: number[];
    subjects?: BilingualText[];
  }) {
    return request<{ class: ClassRoom }>('/api/classes', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  createStudent(body: {
    classId: string;
    rollNo: number;
    name: string;
    guardianName?: string;
    guardianPhone?: string;
    preferredLanguage?: Language;
  }) {
    return request<{ student: Student }>('/api/students', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
};
