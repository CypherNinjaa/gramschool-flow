import type { Language } from '../types/domain';

export function toLocalISODate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getWeekStartMonday(dateInput: Date | string = new Date()): string {
  const date =
    typeof dateInput === 'string'
      ? new Date(`${dateInput.slice(0, 10)}T00:00:00`)
      : new Date(dateInput);
  const day = date.getDay(); // 0=Sun, 1=Mon
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return toLocalISODate(date);
}

export function shiftDateDays(isoDate: string, daysDelta: number): string {
  const date = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  date.setDate(date.getDate() + daysDelta);
  return toLocalISODate(date);
}

export function formatReadableDate(
  isoDateOrTimestamp: string | Date,
  lang: Language,
  includeWeekday = true
): string {
  const date =
    typeof isoDateOrTimestamp === 'string'
      ? new Date(
          isoDateOrTimestamp.length === 10
            ? `${isoDateOrTimestamp}T00:00:00`
            : isoDateOrTimestamp
        )
      : isoDateOrTimestamp;

  if (Number.isNaN(date.getTime())) {
    return String(isoDateOrTimestamp);
  }

  const locale = lang === 'hi' ? 'hi-IN' : 'en-IN';
  return new Intl.DateTimeFormat(locale, {
    weekday: includeWeekday ? 'short' : undefined,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatTimeShort(timestamp: string, lang: Language): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  const locale = lang === 'hi' ? 'hi-IN' : 'en-IN';
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatNumber(val: number, lang: Language): string {
  return new Intl.NumberFormat(lang === 'hi' ? 'hi-IN' : 'en-IN').format(val);
}

export function getTodayDayIndexMonToSat(): number {
  const jsDay = new Date().getDay(); // 0=Sun, 1=Mon..6=Sat
  if (jsDay === 0) return 0; // Sunday defaults to viewing Monday prep
  return jsDay - 1;
}
