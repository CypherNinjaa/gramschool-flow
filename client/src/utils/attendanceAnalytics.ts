import type {
  AttendanceRecord,
  AttendanceReport,
  ChronicAbsentee,
  ClassAttendanceBreakdown,
  ClassRoom,
  DailyAttendanceTrendPoint,
  Student,
} from '../types/domain';
import { shiftDateDays, toLocalISODate } from './date';

export function computeLocalAttendanceReport(
  records: AttendanceRecord[],
  classes: ClassRoom[],
  students: Student[],
  days = 7
): AttendanceReport {
  const today = toLocalISODate();
  const cutoffDate = shiftDateDays(today, -(days - 1));

  const windowRecords = records.filter(
    (rec) => rec.date >= cutoffDate && rec.date <= today
  );

  const classMap = new Map(classes.map((c) => [c._id, c]));
  const studentMap = new Map(students.map((s) => [s._id, s]));

  let totalPresent = 0;
  let totalAbsent = 0;
  let totalLate = 0;
  let totalHalfDay = 0;
  let totalEntries = 0;

  const byClass = new Map<
    string,
    { present: number; total: number; dates: Set<string> }
  >();
  const byDate = new Map<
    string,
    { present: number; absent: number; late: number; halfDay: number; total: number }
  >();

  for (const rec of windowRecords) {
    let clsStat = byClass.get(rec.classId);
    if (!clsStat) {
      clsStat = { present: 0, total: 0, dates: new Set() };
      byClass.set(rec.classId, clsStat);
    }
    clsStat.dates.add(rec.date);

    let dayStat = byDate.get(rec.date);
    if (!dayStat) {
      dayStat = { present: 0, absent: 0, late: 0, halfDay: 0, total: 0 };
      byDate.set(rec.date, dayStat);
    }

    for (const entry of rec.entries || []) {
      totalEntries += 1;
      clsStat.total += 1;
      dayStat.total += 1;

      if (entry.status === 'present') {
        totalPresent += 1;
        clsStat.present += 1;
        dayStat.present += 1;
      } else if (entry.status === 'absent') {
        totalAbsent += 1;
        dayStat.absent += 1;
      } else if (entry.status === 'late') {
        totalLate += 1;
        clsStat.present += 1;
        dayStat.late += 1;
      } else if (entry.status === 'half_day') {
        totalHalfDay += 1;
        clsStat.present += 1;
        dayStat.halfDay += 1;
      }
    }
  }

  const classBreakdown: ClassAttendanceBreakdown[] = classes.map((cls) => {
    const stat = byClass.get(cls._id);
    const totalMarked = stat?.total ?? 0;
    const presentCount = stat?.present ?? 0;
    return {
      classId: cls._id,
      className: cls.name,
      attendanceRate:
        totalMarked > 0 ? Math.round((presentCount / totalMarked) * 100) : 0,
      presentCount,
      totalMarked,
      daysRecorded: stat?.dates.size ?? 0,
    };
  });

  const dailyTrend: DailyAttendanceTrendPoint[] = Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, stat]) => {
      const attended = stat.present + stat.late + stat.halfDay;
      return {
        date,
        label: date.slice(5),
        present: stat.present,
        absent: stat.absent,
        late: stat.late,
        half_day: stat.halfDay,
        rate: stat.total > 0 ? Math.round((attended / stat.total) * 100) : 0,
      };
    });

  // Consecutive absence detection across all locally cached records sorted descending by date
  const sortedAll = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const studentTimeline = new Map<
    string,
    Array<{ date: string; status: string; classId: string }>
  >();

  for (const rec of sortedAll) {
    for (const entry of rec.entries || []) {
      const list = studentTimeline.get(entry.studentId) || [];
      list.push({ date: rec.date, status: entry.status, classId: rec.classId });
      studentTimeline.set(entry.studentId, list);
    }
  }

  const chronicAbsentees: ChronicAbsentee[] = [];
  for (const [studentId, timeline] of studentTimeline.entries()) {
    let streak = 0;
    let lastPresentDate: string | undefined;

    for (const item of timeline) {
      if (item.status === 'absent') {
        streak += 1;
      } else {
        lastPresentDate = item.date;
        break;
      }
    }

    if (streak >= 3) {
      const student = studentMap.get(studentId);
      const classId = student?.classId || timeline[0]?.classId || '';
      const cls = classMap.get(classId);
      chronicAbsentees.push({
        studentId,
        studentName: student?.name || studentId,
        rollNo: student?.rollNo,
        classId,
        className: cls?.name,
        consecutiveAbsences: streak,
        guardianName: student?.guardianName,
        guardianPhone: student?.guardianPhone,
        lastPresentDate,
      });
    }
  }

  chronicAbsentees.sort((a, b) => b.consecutiveAbsences - a.consecutiveAbsences);

  const attendedTotal = totalPresent + totalLate + totalHalfDay;
  const averageRate =
    totalEntries > 0 ? Math.round((attendedTotal / totalEntries) * 100) : 0;

  return {
    summary: {
      averageRate,
      totalRecords: windowRecords.length,
      totalPresent,
      totalAbsent,
      totalLate,
      chronicCount: chronicAbsentees.length,
    },
    classBreakdown,
    dailyTrend,
    chronicAbsentees,
  };
}

export function normalizeServerAttendanceReport(
  raw: unknown,
  fallback: AttendanceReport
): AttendanceReport {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const rawSummary = (obj.summary && typeof obj.summary === 'object'
    ? obj.summary
    : {}) as Record<string, unknown>;

  const rawBreakdown = Array.isArray(obj.classBreakdown) ? obj.classBreakdown : [];
  const rawChronic = Array.isArray(obj.chronicAbsentees) ? obj.chronicAbsentees : [];
  const rawTrend = Array.isArray(obj.dailyTrend) ? obj.dailyTrend : undefined;

  const chronicAbsentees: ChronicAbsentee[] = rawChronic.map((item) => {
    const row = item as Record<string, unknown>;
    return {
      studentId: String(row.studentId || row._id || ''),
      studentName: String(row.studentName || row.name || ''),
      rollNo: typeof row.rollNo === 'number' ? row.rollNo : undefined,
      classId: String(row.classId || ''),
      className: (row.className as ChronicAbsentee['className']) ?? undefined,
      consecutiveAbsences: Number(
        row.consecutiveAbsences ?? row.consecutiveAbsentDays ?? row.consecutiveDays ?? 3
      ),
      guardianName: row.guardianName ? String(row.guardianName) : undefined,
      guardianPhone: row.guardianPhone ? String(row.guardianPhone) : undefined,
      lastPresentDate: row.lastPresentDate
        ? String(row.lastPresentDate)
        : row.lastAbsentDate
        ? String(row.lastAbsentDate)
        : undefined,
    };
  });

  const classBreakdown: ClassAttendanceBreakdown[] =
    rawBreakdown.length > 0
      ? rawBreakdown.map((item) => {
          const row = item as Record<string, unknown>;
          return {
            classId: String(row.classId || row._id || ''),
            className: (row.className ?? row.name) as ClassAttendanceBreakdown['className'],
            attendanceRate: Number(
              row.attendanceRate ?? row.rate ?? row.percentage ?? 0
            ),
            presentCount: Number(row.presentCount ?? row.present ?? 0),
            totalMarked: Number(row.totalMarked ?? row.totalMarks ?? row.total ?? 0),
            daysRecorded:
              typeof row.daysRecorded === 'number' ? row.daysRecorded : undefined,
          };
        })
      : fallback.classBreakdown;

  const averageRate = Number(
    rawSummary.averageRate ??
      rawSummary.overallRate ??
      rawSummary.attendanceRate ??
      fallback.summary.averageRate
  );

  return {
    summary: {
      averageRate: Number.isFinite(averageRate)
        ? Math.round(averageRate)
        : fallback.summary.averageRate,
      totalRecords: Number(
        rawSummary.totalRecords ??
          rawSummary.recordCount ??
          fallback.summary.totalRecords
      ),
      totalPresent: Number(
        rawSummary.totalPresent ?? rawSummary.present ?? fallback.summary.totalPresent
      ),
      totalAbsent: Number(
        rawSummary.totalAbsent ?? rawSummary.absent ?? fallback.summary.totalAbsent
      ),
      totalLate: Number(
        rawSummary.totalLate ?? rawSummary.late ?? fallback.summary.totalLate
      ),
      chronicCount: chronicAbsentees.length,
    },
    classBreakdown,
    dailyTrend:
      (rawTrend as DailyAttendanceTrendPoint[] | undefined) ?? fallback.dailyTrend,
    chronicAbsentees,
  };
}
