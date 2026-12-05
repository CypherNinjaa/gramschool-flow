export type UserRole = 'admin' | 'teacher' | 'student';
export type TeacherStatus = 'active' | 'blocked' | 'deactivated';
export type SubjectColorToken = 'cobalt' | 'teal' | 'plum' | 'ochre' | 'forest' | 'coral';
export type AttendanceStatus = 'present' | 'absent' | 'late';

export interface School {
  _id: string;
  name: string;
  code: string;
  address: string;
  board: string;
  academicSession: string;
  workStartTime: string;
  workEndTime: string;
  defaultSlotMinutes: number;
  breakEnabled?: boolean;
  breakLabel?: string;
  breakStartTime?: string;
  breakEndTime?: string;
  activeDays: number[];
  phone: string;
  email: string;
  classCount?: number;
  teacherCount?: number;
  studentCount?: number;
}

export interface MinimalClass {
  _id: string;
  name: string;
  section: string;
  roomNumber?: string;
  academicYear?: string;
  studentCount?: number;
  classTeacher?: {
    _id: string;
    fullName: string;
    employeeCode: string;
    email: string;
    phone?: string;
    specialization?: string;
  } | null;
}

export interface Subject {
  _id: string;
  schoolId: string;
  name: string;
  code: string;
  colorToken: SubjectColorToken;
  weeklyTargetPeriods: number;
}

export interface AuthUser {
  _id: string;
  fullName: string;
  email: string;
  employeeCode: string;
  studentCode?: string;
  rollNumber?: string;
  guardianName?: string;
  guardianPhone?: string;
  gender?: 'male' | 'female' | 'other' | '';
  dateOfBirth?: string;
  role: UserRole;
  status: TeacherStatus;
  schoolId: string;
  classId?: string;
  school?: School | null;
  phone?: string;
  specialization?: string;
  subjectIds?: Subject[] | string[];
  assignedClass: MinimalClass | null;
  teachingStats?: {
    weeklyPeriodsCount: number;
    weeklyHours: number;
    classesTaught: { _id: string; name: string; section: string }[];
    weeklySlots: ScheduleSlot[];
  };
}

export interface TeacherRecord {
  _id: string;
  schoolId: string;
  fullName: string;
  email: string;
  employeeCode: string;
  role: 'teacher';
  status: TeacherStatus;
  phone: string;
  specialization: string;
  subjectIds: Subject[];
  assignedClass: MinimalClass | null;
  weeklyPeriodsCount: number;
  weeklyHours: number;
}

export interface ClassRoom {
  _id: string;
  schoolId: string;
  name: string;
  section: string;
  roomNumber: string;
  academicYear: string;
  classTeacherId: {
    _id: string;
    fullName: string;
    email: string;
    employeeCode: string;
    status: TeacherStatus;
  } | null;
  studentCount?: number;
  scheduledPeriodsCount?: number;
}

export interface StudentPromotionEntry {
  fromClassId: string | null;
  fromClassName: string;
  toClassId: string | null;
  toClassName: string;
  fromRollNumber: string;
  toRollNumber: string;
  academicSession: string;
  action: 'promoted' | 'graduated' | 'transferred';
  note: string;
  promotedAt: string;
}

export interface StudentRecord {
  _id: string;
  schoolId: string;
  classId: MinimalClass | string | null;
  rollNumber: string;
  studentCode?: string;
  email?: string;
  fullName: string;
  guardianName: string;
  guardianPhone: string;
  gender: 'male' | 'female' | 'other' | '';
  dateOfBirth: string;
  status: 'active' | 'graduated' | 'inactive';
  graduatedAt?: string | null;
  graduatedSession?: string;
  graduatedFromClass?: string;
  promotionHistory?: StudentPromotionEntry[];
}

export interface PromoteStudentsResponse {
  action: 'promote' | 'graduate';
  academicSession: string;
  promotedCount: number;
  graduatedCount: number;
  results: {
    studentId: string;
    fullName: string;
    fromClassName: string;
    toClassName: string;
    fromRollNumber: string;
    toRollNumber: string;
    rollChanged: boolean;
  }[];
}

export interface RolloverAcademicYearResponse {
  previousSession: string;
  academicSession: string;
  promotedCount: number;
  graduatedCount: number;
  retainedCount: number;
  skippedClasses: number;
  classBreakdown: {
    fromClassName: string;
    toClassName: string;
    action: 'promote' | 'graduate';
    movedCount: number;
  }[];
}

export interface StudentDashboardResponse {
  student: {
    _id: string;
    rollNumber: string;
    studentCode?: string;
    email?: string;
    fullName: string;
    guardianName: string;
    guardianPhone: string;
    gender: string;
    dateOfBirth: string;
    status: 'active' | 'graduated' | 'inactive';
    graduatedAt?: string | null;
    graduatedSession?: string;
    graduatedFromClass?: string;
    promotionHistory?: StudentPromotionEntry[];
    schoolId: School;
    classId: {
      _id: string;
      name: string;
      section: string;
      roomNumber?: string;
      academicYear?: string;
      classTeacherId?: {
        _id: string;
        fullName: string;
        employeeCode: string;
        email: string;
        phone?: string;
        specialization?: string;
      } | null;
    } | null;
  };
  weeklyPeriodsCount: number;
  classSchedule?: ScheduleSlot[];
  subjects?: Subject[];
  attendanceSummary: {
    totalDays: number;
    presentDays: number;
    absentDays: number;
    lateDays: number;
    rate: number | null;
  };
  attendanceHistory: {
    date: string;
    className?: string;
    status: AttendanceStatus;
    note: string;
    takenBy: string;
    submittedAt: string;
  }[];
}

export interface ScheduleSlot {
  _id: string;
  schoolId: string;
  classId: MinimalClass;
  teacherId: {
    _id: string;
    fullName: string;
    employeeCode: string;
    status: TeacherStatus;
  };
  subjectId: {
    _id: string;
    name: string;
    code: string;
    colorToken: SubjectColorToken;
  };
  dayOfWeek: number; // 0=Mon .. 6=Sun
  startTime: string;
  endTime: string;
  startMin: number;
  endMin: number;
  room: string;
  notes: string;
}

export interface AttendanceEntry {
  studentId: string;
  status: AttendanceStatus;
  note: string;
}

export interface AttendanceRecord {
  _id: string;
  schoolId: string;
  classId: string;
  date: string;
  takenByTeacherId: {
    _id: string;
    fullName: string;
    employeeCode: string;
  } | string;
  entries: AttendanceEntry[];
  summary: {
    total: number;
    present: number;
    absent: number;
    late: number;
  };
  submittedAt: string;
}

export interface ComplianceClassRow {
  classId: string;
  className: string;
  section: string;
  roomNumber: string;
  classTeacher: {
    _id: string;
    fullName: string;
    email: string;
    employeeCode: string;
    status: TeacherStatus;
  } | null;
  status: 'submitted' | 'pending' | 'unassigned';
  totalStudents: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  attendanceRate: number | null;
  takenBy: { _id: string; fullName: string; employeeCode: string } | null;
  submittedAt: string | null;
}

export interface ComplianceResponse {
  date: string;
  summary: {
    totalClasses: number;
    submittedCount: number;
    pendingCount: number;
    unassignedCount: number;
    totalStudents: number;
    presentToday: number;
    absentToday: number;
    lateToday: number;
    attendanceRate: number;
  };
  classes: ComplianceClassRow[];
}

export interface AttendanceSummaryResponse {
  from: string;
  to: string;
  daily: {
    date: string;
    present: number;
    absent: number;
    late: number;
    total: number;
    rate: number;
  }[];
  byClass: {
    classId: string;
    className: string;
    section: string;
    present: number;
    absent: number;
    late: number;
    total: number;
    rate: number;
  }[];
}
