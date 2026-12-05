import { ApiError } from './apiError.js';

export const DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function parseTimeToMinutes(timeStr, fieldName = 'time') {
  if (typeof timeStr !== 'string') {
    throw new ApiError(400, `Invalid ${fieldName}: expected HH:mm format.`, 'INVALID_TIME');
  }
  const match = TIME_REGEX.exec(timeStr.trim());
  if (!match) {
    throw new ApiError(
      400,
      `Invalid ${fieldName} "${timeStr}": must be HH:mm between 00:00 and 23:59.`,
      'INVALID_TIME'
    );
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

export function parseTimeRange(startTime, endTime) {
  const startMin = parseTimeToMinutes(startTime, 'startTime');
  const endMin = parseTimeToMinutes(endTime, 'endTime');
  if (endMin <= startMin) {
    throw new ApiError(
      400,
      `endTime (${endTime}) must be strictly later than startTime (${startTime}).`,
      'INVALID_TIME_RANGE'
    );
  }
  return { startMin, endMin };
}

export function isValidDateString(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function assertValidDateString(dateStr, fieldName = 'date') {
  if (!isValidDateString(dateStr)) {
    throw new ApiError(400, `Invalid ${fieldName}: expected YYYY-MM-DD.`, 'INVALID_DATE');
  }
  return dateStr;
}

export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysLocal(date, offsetDays) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offsetDays);
  return getLocalDateString(copy);
}
