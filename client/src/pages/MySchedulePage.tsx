import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Download,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, ApiError, downloadAuthenticatedCsv } from '@/lib/api';
import { exportSchedulePdf } from '@/lib/exportUtils';
import {
  DAY_NAMES_SHORT,
  SUBJECT_PALETTE,
  addDays,
  cn,
  formatLocalDate,
  formatShortCalendarDate,
  formatWeekRange,
  generateTimeRows,
  getMondayOfWeek,
  intervalsOverlap,
} from '@/lib/utils';
import type { ScheduleSlot } from '@/types/domain';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/Popover';

export const MySchedulePage: React.FC = () => {
  const { user, activeSchool } = useAuth();
  const [slots, setSlots] = useState<ScheduleSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [weekMonday, setWeekMonday] = useState<Date>(() => getMondayOfWeek(new Date()));

  const loadMySchedule = useCallback(async () => {
    if (!user || !activeSchool) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ slots: ScheduleSlot[] }>(
        `/api/schedules?schoolId=${activeSchool._id}&teacherId=${user._id}`
      );
      setSlots(res.slots);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load teaching schedule');
    } finally {
      setLoading(false);
    }
  }, [user, activeSchool]);

  useEffect(() => {
    loadMySchedule();
  }, [loadMySchedule]);

  const breakConfig = useMemo(
    () => ({
      enabled: Boolean(activeSchool?.breakEnabled),
      label: activeSchool?.breakLabel || 'Lunch Break',
      startTime: activeSchool?.breakStartTime || '12:00',
      endTime: activeSchool?.breakEndTime || '12:30',
    }),
    [activeSchool]
  );

  const timeRows = useMemo(
    () =>
      generateTimeRows(
        activeSchool?.workStartTime || '08:00',
        activeSchool?.workEndTime || '15:00',
        activeSchool?.defaultSlotMinutes || 60,
        breakConfig
      ),
    [activeSchool, breakConfig]
  );

  const weekDates = useMemo(
    () => DAY_NAMES_SHORT.map((_, i) => addDays(weekMonday, i)),
    [weekMonday]
  );
  const todayStr = formatLocalDate(new Date());

  const handleExportCsv = async () => {
    if (!user || !activeSchool) return;
    try {
      await downloadAuthenticatedCsv(
        `/api/schedules/export?schoolId=${activeSchool._id}&teacherId=${user._id}`,
        `my-schedule.csv`
      );
      toast.success('Timetable CSV downloaded');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Export failed');
    }
  };

  const handleExportPdf = () => {
    if (!user || !activeSchool) return;
    exportSchedulePdf({
      title: `${activeSchool.name} — ${user.fullName} Weekly Schedule`,
      subtitle: `Week of ${formatWeekRange(weekMonday)} · Employee ID: ${user.employeeCode}`,
      slots,
      workStartTime: activeSchool.workStartTime,
      workEndTime: activeSchool.workEndTime,
      slotMinutes: activeSchool.defaultSlotMinutes,
      breakConfig,
      showClassInsteadOfTeacher: true,
    });
    toast.success('Timetable PDF downloaded');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">My Teaching Schedule</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Weekly timetable assigned by your school administrator across classes and subjects.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user?.assignedClass ? (
            <Badge variant="cobalt">
              Class Teacher: {user.assignedClass.name}-{user.assignedClass.section}
            </Badge>
          ) : (
            <Badge variant="neutral">Subject Teacher</Badge>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="sm">
                <Download className="h-3.5 w-3.5" />
                Export schedule
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={handleExportPdf}>
                <FileText className="h-4 w-4 text-cobalt" />
                Download Weekly PDF
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={handleExportCsv}>
                <FileSpreadsheet className="h-4 w-4 text-ok" />
                Download CSV
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Week Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3">
        <p className="text-xs font-medium text-ink-secondary tabular">
          Total assigned periods: <span className="font-semibold text-ink">{slots.length} / week</span>
        </p>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-line bg-ground p-0.5">
            <button
              type="button"
              onClick={() => setWeekMonday((d) => addDays(d, -7))}
              aria-label="Previous week"
              className="rounded-md p-1.5 text-ink-secondary hover:bg-surface hover:text-ink"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setWeekMonday(getMondayOfWeek(new Date()))}
              className="px-2.5 py-1 text-xs font-medium text-ink hover:text-cobalt tabular"
            >
              {formatWeekRange(weekMonday)}
            </button>
            <button
              type="button"
              onClick={() => setWeekMonday((d) => addDays(d, 7))}
              aria-label="Next week"
              className="rounded-md p-1.5 text-ink-secondary hover:bg-surface hover:text-ink"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-ink-muted" />
            <input
              type="date"
              aria-label="Pick week"
              value={formatLocalDate(weekMonday)}
              onChange={(e) =>
                e.target.value && setWeekMonday(getMondayOfWeek(new Date(`${e.target.value}T00:00:00`)))
              }
              className="h-8 rounded-lg border border-line bg-surface pl-8 pr-2.5 text-xs text-ink tabular focus:border-cobalt focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Mon-Sun Grid */}
      <div className="rounded-xl border border-line bg-surface overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-ink-muted">Loading your schedule...</div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[780px]">
              <div className="grid grid-cols-[92px_repeat(7,minmax(100px,1fr))] border-b border-line bg-ground">
                <div className="px-3 py-2.5 text-[11px] font-semibold text-ink-secondary">Time</div>
                {DAY_NAMES_SHORT.map((day, idx) => {
                  const dateObj = weekDates[idx];
                  const isToday = formatLocalDate(dateObj) === todayStr;
                  return (
                    <div
                      key={day}
                      className={cn('border-l border-line px-2.5 py-2', isToday && 'bg-cobalt-soft/60')}
                    >
                      <p className={cn('text-xs font-semibold', isToday ? 'text-cobalt' : 'text-ink')}>
                        {day}
                      </p>
                      <p className="text-[11px] text-ink-muted tabular">
                        {formatShortCalendarDate(dateObj)}
                      </p>
                    </div>
                  );
                })}
              </div>

              {timeRows.map((row) =>
                row.isBreak ? (
                  <div
                    key={`break-${row.startTime}`}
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
                    const slot = slots.find(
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
                          <div
                            className={cn(
                              'h-full rounded-lg border px-2.5 py-2',
                              palette.bg,
                              palette.border
                            )}
                          >
                            <p className={cn('text-xs font-semibold truncate', palette.text)}>
                              {slot.subjectId?.name}
                            </p>
                            <p className="mt-1 text-[11px] font-medium text-ink">
                              {slot.classId?.name}-{slot.classId?.section}
                            </p>
                            <p className="mt-0.5 text-[10px] text-ink-secondary tabular">
                              {slot.startTime}–{slot.endTime}
                              {slot.room ? ` · ${slot.room}` : ''}
                            </p>
                          </div>
                        ) : (
                          <div className="flex h-full items-center justify-center text-[11px] text-ink-muted/60">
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
        )}
      </div>
    </div>
  );
};
