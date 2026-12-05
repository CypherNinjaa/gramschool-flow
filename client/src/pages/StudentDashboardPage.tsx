import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Coffee, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest, ApiError, downloadAuthenticatedCsv } from '@/lib/api';
import { exportSchedulePdf } from '@/lib/exportUtils';
import {
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  SUBJECT_PALETTE,
  cn,
  generateTimeRows,
  intervalsOverlap,
} from '@/lib/utils';
import type { AttendanceStatus, StudentDashboardResponse } from '@/types/domain';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { PaginationBar, usePagination } from '@/components/ui/PaginationBar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/Popover';

interface StudentDashboardPageProps {
  section?: 'overview' | 'routine' | 'attendance';
}

export const StudentDashboardPage: React.FC<StudentDashboardPageProps> = ({
  section = 'overview',
}) => {
  const [data, setData] = useState<StudentDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all');
  const [routineDayFilter, setRoutineDayFilter] = useState<'all' | number>('all');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<StudentDashboardResponse>('/api/students/me/dashboard');
      setData(res);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to load student portal');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const student = data?.student;
  const school = student?.schoolId;
  const classRoom = student?.classId;
  const classTeacher = classRoom?.classTeacherId || null;
  const schedule = data?.classSchedule || [];
  const history = data?.attendanceHistory || [];

  const filteredHistory = useMemo(
    () =>
      statusFilter === 'all' ? history : history.filter((item) => item.status === statusFilter),
    [history, statusFilter]
  );

  const filteredRoutine = useMemo(
    () =>
      routineDayFilter === 'all'
        ? schedule
        : schedule.filter((s) => s.dayOfWeek === routineDayFilter),
    [schedule, routineDayFilter]
  );

  const historyPager = usePagination(filteredHistory, 10);
  const routinePager = usePagination(filteredRoutine, 10);

  useEffect(() => {
    historyPager.setCurrentPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  useEffect(() => {
    routinePager.setCurrentPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routineDayFilter]);

  const breakConfig = useMemo(
    () => ({
      enabled: Boolean(school?.breakEnabled),
      label: school?.breakLabel || 'Lunch Break',
      startTime: school?.breakStartTime || '12:00',
      endTime: school?.breakEndTime || '12:30',
    }),
    [school]
  );

  const timeRows = useMemo(
    () =>
      generateTimeRows(
        school?.workStartTime || '08:00',
        school?.workEndTime || '15:00',
        school?.defaultSlotMinutes || 60,
        breakConfig
      ),
    [school, breakConfig]
  );

  const handleExportRoutineCsv = async () => {
    try {
      await downloadAuthenticatedCsv('/api/schedules/export', 'my-class-routine.csv');
      toast.success('Class routine CSV downloaded');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Export failed');
    }
  };

  const handleExportRoutinePdf = () => {
    if (!school || !classRoom) return;
    exportSchedulePdf({
      title: `${school.name} — ${classRoom.name}-${classRoom.section} Class Routine`,
      subtitle: `Student: ${student?.fullName} (Roll #${student?.rollNumber}) · Class Teacher: ${classTeacher?.fullName || 'Unassigned'}`,
      slots: schedule,
      workStartTime: school.workStartTime,
      workEndTime: school.workEndTime,
      slotMinutes: school.defaultSlotMinutes,
      breakConfig,
    });
    toast.success('Class routine PDF downloaded');
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-line bg-surface p-10 text-center text-sm text-ink-muted">
        Loading your student portal...
      </div>
    );
  }

  if (!data || !student || !classRoom) {
    return (
      <div className="rounded-xl border border-err-border bg-err-soft p-6 text-sm text-err">
        Unable to load student academic record.
      </div>
    );
  }

  const pageHeading =
    section === 'routine'
      ? `Class Routine · ${classRoom.name}-${classRoom.section}`
      : section === 'attendance'
      ? 'My Attendance History'
      : `Welcome, ${student.fullName}`;

  const pageDesc =
    section === 'routine'
      ? `Weekly timetable for ${classRoom.name}-${classRoom.section} (Room ${classRoom.roomNumber || '—'}).`
      : section === 'attendance'
      ? 'Your complete recorded daily roll-call log and attendance rate.'
      : `${school?.name} · ${classRoom.name}-${classRoom.section} · Roll #${student.rollNumber} (${student.studentCode || 'Student'})`;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">{pageHeading}</h1>
          <p className="mt-1 text-sm text-ink-secondary">{pageDesc}</p>
        </div>

        {(section === 'overview' || section === 'routine') && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="sm">
                <Download className="h-3.5 w-3.5" />
                Export class routine
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={handleExportRoutinePdf}>
                <FileText className="h-4 w-4 text-cobalt" />
                Download Weekly PDF
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={handleExportRoutineCsv}>
                <FileSpreadsheet className="h-4 w-4 text-ok" />
                Download Routine CSV
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Overview Section: Class, Class Teacher & Attendance Summary Table Views */}
      {section === 'overview' && (
        <>
          <div className="rounded-xl border border-line bg-surface overflow-hidden">
            <div className="border-b border-line bg-ground px-4 py-3">
              <h2 className="font-display text-sm font-semibold text-ink">
                Class, Class Teacher & Attendance Summary
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-ground/60 font-medium text-ink-secondary">
                    <th className="px-4 py-2.5">Class & Room</th>
                    <th className="px-4 py-2.5">Class Teacher</th>
                    <th className="px-4 py-2.5">Teacher Contact</th>
                    <th className="px-4 py-2.5">Present Days</th>
                    <th className="px-4 py-2.5">Absent / Late</th>
                    <th className="px-4 py-2.5">Attendance Rate</th>
                    <th className="px-4 py-2.5">Weekly Periods</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-4 py-3 font-medium text-ink">
                      {classRoom.name}-{classRoom.section} (Room {classRoom.roomNumber || '—'})
                    </td>
                    <td className="px-4 py-3 font-medium text-ink">
                      {classTeacher
                        ? `${classTeacher.fullName} (${classTeacher.employeeCode})`
                        : 'Unassigned'}
                    </td>
                    <td className="px-4 py-3 text-ink-secondary tabular">
                      {classTeacher ? classTeacher.email : '—'}
                      {classTeacher?.phone ? ` · ${classTeacher.phone}` : ''}
                    </td>
                    <td className="px-4 py-3 font-semibold text-ok tabular">
                      {data.attendanceSummary.presentDays} / {data.attendanceSummary.totalDays}
                    </td>
                    <td className="px-4 py-3 text-ink tabular">
                      <span className="text-err font-medium">{data.attendanceSummary.absentDays}</span>{' '}
                      absent ·{' '}
                      <span className="text-warn font-medium">{data.attendanceSummary.lateDays}</span>{' '}
                      late
                    </td>
                    <td className="px-4 py-3 font-semibold text-cobalt tabular">
                      {data.attendanceSummary.rate !== null ? `${data.attendanceSummary.rate}%` : '—'}
                    </td>
                    <td className="px-4 py-3 font-medium text-ink tabular">
                      {schedule.length} periods / wk
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Class Routine Table Preview */}
          <div className="rounded-xl border border-line bg-surface overflow-hidden">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-line bg-ground px-4 py-3">
              <h2 className="font-display text-sm font-semibold text-ink">
                Class Routine ({classRoom.name}-{classRoom.section})
              </h2>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setRoutineDayFilter('all')}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                    routineDayFilter === 'all'
                      ? 'bg-cobalt text-white'
                      : 'text-ink-secondary hover:bg-subtle'
                  )}
                >
                  All Days
                </button>
                {DAY_NAMES_SHORT.map((d, idx) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setRoutineDayFilter(idx)}
                    className={cn(
                      'rounded-md px-2 py-1 text-xs font-medium transition-colors',
                      routineDayFilter === idx
                        ? 'bg-cobalt text-white'
                        : 'text-ink-secondary hover:bg-subtle'
                    )}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-ground/60 font-medium text-ink-secondary">
                    <th className="px-4 py-2.5">Day</th>
                    <th className="px-4 py-2.5">Time</th>
                    <th className="px-4 py-2.5">Subject</th>
                    <th className="px-4 py-2.5">Teacher</th>
                    <th className="px-4 py-2.5">Room</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {routinePager.totalItems === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-ink-muted">
                        No classes scheduled for this filter yet.
                      </td>
                    </tr>
                  ) : (
                    routinePager.pageItems.map((slot) => {
                      const palette =
                        SUBJECT_PALETTE[slot.subjectId?.colorToken] || SUBJECT_PALETTE.cobalt;
                      return (
                        <tr key={slot._id} className="hover:bg-ground/40">
                          <td className="px-4 py-2.5 font-medium text-ink">
                            {DAY_NAMES_FULL[slot.dayOfWeek]}
                          </td>
                          <td className="px-4 py-2.5 text-ink-secondary tabular">
                            {slot.startTime}–{slot.endTime}
                          </td>
                          <td className="px-4 py-2.5">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-medium',
                                palette.bg,
                                palette.border,
                                palette.text
                              )}
                            >
                              <span className={cn('h-1.5 w-1.5 rounded-full', palette.dot)} />
                              {slot.subjectId?.name}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 font-medium text-ink">
                            {slot.teacherId?.fullName}
                          </td>
                          <td className="px-4 py-2.5 text-ink-secondary tabular">
                            {slot.room || classRoom.roomNumber || '—'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {routinePager.totalItems > 0 && (
              <PaginationBar
                totalItems={routinePager.totalItems}
                currentPage={routinePager.currentPage}
                pageSize={routinePager.pageSize}
                onPageChange={routinePager.setCurrentPage}
                onPageSizeChange={routinePager.setPageSize}
                itemLabel="periods"
              />
            )}
          </div>
        </>
      )}

      {/* Routine Grid View Section */}
      {section === 'routine' && (
        <div className="rounded-xl border border-line bg-surface overflow-hidden">
          <div className="overflow-x-auto">
            <div className="min-w-[780px]">
              <div className="grid grid-cols-[92px_repeat(7,minmax(100px,1fr))] border-b border-line bg-ground">
                <div className="px-3 py-2.5 text-[11px] font-semibold text-ink-secondary">Time</div>
                {DAY_NAMES_SHORT.map((day) => (
                  <div key={day} className="border-l border-line px-2.5 py-2.5 text-xs font-semibold text-ink">
                    {day}
                  </div>
                ))}
              </div>
              {timeRows.map((row) =>
                row.isBreak ? (
                  <div
                    key={`st-break-${row.startTime}`}
                    className="grid grid-cols-[92px_minmax(0,1fr)] border-b border-line bg-warn-soft/60"
                  >
                    <div className="flex flex-col justify-center px-3 py-2 text-[11px] font-medium text-warn tabular border-r border-line">
                      <span>{row.startTime}</span>
                      <span>{row.endTime}</span>
                    </div>
                    <div className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-warn">
                      <Coffee className="h-3.5 w-3.5" />
                      <span>{row.label || 'Lunch Break'}</span>
                    </div>
                  </div>
                ) : (
                  <div
                    key={row.startTime}
                    className="grid grid-cols-[92px_repeat(7,minmax(100px,1fr))] border-b border-line last:border-b-0"
                  >
                    <div className="flex flex-col justify-center bg-ground/50 px-3 py-2 text-[11px] font-medium text-ink-secondary tabular">
                      <span>{row.startTime}</span>
                      <span className="text-ink-muted">{row.endTime}</span>
                    </div>
                    {DAY_NAMES_SHORT.map((_, dayIdx) => {
                      const slot = schedule.find(
                        (s) =>
                          s.dayOfWeek === dayIdx &&
                          intervalsOverlap(s.startMin, s.endMin, row.startMin, row.endMin)
                      );
                      const palette = slot
                        ? SUBJECT_PALETTE[slot.subjectId?.colorToken] || SUBJECT_PALETTE.cobalt
                        : null;
                      return (
                        <div key={`${dayIdx}-${row.startTime}`} className="border-l border-line min-h-[78px] p-1.5">
                          {slot && palette ? (
                            <div className={cn('h-full rounded-lg border px-2.5 py-2', palette.bg, palette.border)}>
                              <p className={cn('text-xs font-semibold truncate', palette.text)}>
                                {slot.subjectId?.name}
                              </p>
                              <p className="mt-1 text-[11px] font-medium text-ink truncate">
                                {slot.teacherId?.fullName}
                              </p>
                              <p className="mt-0.5 text-[10px] text-ink-secondary tabular">
                                {slot.startTime}–{slot.endTime}
                              </p>
                            </div>
                          ) : (
                            <div className="flex h-full items-center justify-center text-[11px] text-ink-muted/50">
                              —
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* Attendance History Section (also rendered below Overview & Routine table!) */}
      {(section === 'overview' || section === 'attendance') && (
        <div className="rounded-xl border border-line bg-surface overflow-hidden">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-line bg-ground px-4 py-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">
                My Attendance History
              </h2>
              <p className="text-xs text-ink-muted tabular">
                {data.attendanceSummary.presentDays} present · {data.attendanceSummary.absentDays} absent · {data.attendanceSummary.lateDays} late
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              {(['all', 'present', 'absent', 'late'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors',
                    statusFilter === st
                      ? 'bg-cobalt text-white'
                      : 'text-ink-secondary hover:bg-subtle'
                  )}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-ground/60 font-medium text-ink-secondary">
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Marked By</th>
                  <th className="px-4 py-2.5">Teacher Remark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {historyPager.totalItems === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-ink-muted">
                      No attendance records match this filter.
                    </td>
                  </tr>
                ) : (
                  historyPager.pageItems.map((item) => (
                    <tr key={item.date} className="hover:bg-ground/40">
                      <td className="px-4 py-2.5 font-medium text-ink tabular">{item.date}</td>
                      <td className="px-4 py-2.5">
                        <Badge
                          variant={
                            item.status === 'present'
                              ? 'ok'
                              : item.status === 'absent'
                              ? 'err'
                              : 'warn'
                          }
                          className="capitalize"
                        >
                          {item.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-ink">{item.takenBy}</td>
                      <td className="px-4 py-2.5 text-ink-secondary">{item.note || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {historyPager.totalItems > 0 && (
            <PaginationBar
              totalItems={historyPager.totalItems}
              currentPage={historyPager.currentPage}
              pageSize={historyPager.pageSize}
              onPageChange={historyPager.setCurrentPage}
              onPageSizeChange={historyPager.setPageSize}
              itemLabel="attendance days"
            />
          )}
        </div>
      )}
    </div>
  );
};
