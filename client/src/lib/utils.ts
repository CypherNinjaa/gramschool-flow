import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { SubjectColorToken } from '@/types/domain';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const DAY_NAMES_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const DAY_NAMES_FULL = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export const SUBJECT_PALETTE: Record<
  SubjectColorToken,
  { bg: string; border: string; text: string; dot: string; label: string }
> = {
  cobalt: {
    bg: 'bg-[#EFF6FF]',
    border: 'border-[#BFDBFE]',
    text: 'text-[#1E3A8A]',
    dot: 'bg-[#1D4ED8]',
    label: 'Cobalt',
  },
  teal: {
    bg: 'bg-[#F0FDFA]',
    border: 'border-[#99F6E4]',
    text: 'text-[#115E59]',
    dot: 'bg-[#0F766E]',
    label: 'Teal',
  },
  plum: {
    bg: 'bg-[#F5F3FF]',
    border: 'border-[#DDD6FE]',
    text: 'text-[#4C1D95]',
    dot: 'bg-[#6D28D9]',
    label: 'Plum',
  },
  ochre: {
    bg: 'bg-[#FFFBEB]',
    border: 'border-[#FDE68A]',
    text: 'text-[#78350F]',
    dot: 'bg-[#B45309]',
    label: 'Ochre',
  },
  forest: {
    bg: 'bg-[#F0FDF4]',
    border: 'border-[#BBF7D0]',
    text: 'text-[#14532D]',
    dot: 'bg-[#15803D]',
    label: 'Forest',
  },
  coral: {
    bg: 'bg-[#FFF1F2]',
    border: 'border-[#FECDD3]',
    text: 'text-[#881337]',
    dot: 'bg-[#BE123C]',
    label: 'Coral',
  },
};

export function formatLocalDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMondayOfWeek(referenceDate: Date): Date {
  const d = new Date(referenceDate);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0=Sun, 1=Mon..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function formatShortCalendarDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatWeekRange(monday: Date): string {
  const sunday = addDays(monday, 6);
  const startMonth = monday.toLocaleDateString('en-US', { month: 'short' });
  const endMonth = sunday.toLocaleDateString('en-US', { month: 'short' });
  if (startMonth === endMonth) {
    return `${startMonth} ${monday.getDate()}–${sunday.getDate()}, ${sunday.getFullYear()}`;
  }
  return `${startMonth} ${monday.getDate()} – ${endMonth} ${sunday.getDate()}, ${sunday.getFullYear()}`;
}

export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMin: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMin));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export interface TimetableBreakConfig {
  enabled?: boolean;
  label?: string;
  startTime?: string;
  endTime?: string;
}

export interface TimetableGridRow {
  startTime: string;
  endTime: string;
  startMin: number;
  endMin: number;
  isBreak: boolean;
  label?: string;
}

export function generateTimeRows(
  workStartTime = '08:00',
  workEndTime = '15:00',
  slotMinutes = 60,
  breakConfig?: TimetableBreakConfig
): TimetableGridRow[] {
  const start = parseTimeToMinutes(workStartTime);
  const end = parseTimeToMinutes(workEndTime);
  const step = Math.max(15, Math.min(180, slotMinutes || 60));
  if (end <= start) return [];

  const rows: TimetableGridRow[] = [];

  if (breakConfig?.enabled && breakConfig.startTime && breakConfig.endTime) {
    const bStart = parseTimeToMinutes(breakConfig.startTime);
    const bEnd = parseTimeToMinutes(breakConfig.endTime);
    if (bStart < bEnd && bStart > start && bEnd < end) {
      for (let cur = start; cur + step <= bStart; cur += step) {
        rows.push({
          startTime: minutesToTime(cur),
          endTime: minutesToTime(cur + step),
          startMin: cur,
          endMin: cur + step,
          isBreak: false,
        });
      }
      rows.push({
        startTime: minutesToTime(bStart),
        endTime: minutesToTime(bEnd),
        startMin: bStart,
        endMin: bEnd,
        isBreak: true,
        label: breakConfig.label || 'Lunch Break',
      });
      for (let cur = bEnd; cur + step <= end; cur += step) {
        rows.push({
          startTime: minutesToTime(cur),
          endTime: minutesToTime(cur + step),
          startMin: cur,
          endMin: cur + step,
          isBreak: false,
        });
      }
      return rows;
    }
  }

  for (let cur = start; cur + step <= end; cur += step) {
    rows.push({
      startTime: minutesToTime(cur),
      endTime: minutesToTime(cur + step),
      startMin: cur,
      endMin: cur + step,
      isBreak: false,
    });
  }
  return rows;
}

export function intervalsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}
