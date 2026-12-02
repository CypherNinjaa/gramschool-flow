/**
 * Format a Date object as YYYY-MM-DD in Asia/Kolkata (IST) timezone.
 * @param {Date} [date=new Date()]
 * @returns {string}
 */
export function toIstDateString(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Return a YYYY-MM-DD string shifted by deltaDays from baseDate in IST.
 * @param {number} deltaDays
 * @param {Date} [baseDate=new Date()]
 * @returns {string}
 */
export function shiftIstDate(deltaDays, baseDate = new Date()) {
  const shifted = new Date(baseDate.getTime() + deltaDays * 24 * 60 * 60 * 1000);
  return toIstDateString(shifted);
}

/**
 * Return Monday (YYYY-MM-DD) of the current week in IST.
 * @param {Date} [baseDate=new Date()]
 * @returns {string}
 */
export function getCurrentWeekStartIst(baseDate = new Date()) {
  const todayStr = toIstDateString(baseDate);
  const utcMid = new Date(`${todayStr}T00:00:00.000Z`);
  const dayOfWeek = utcMid.getUTCDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  utcMid.setUTCDate(utcMid.getUTCDate() + diffToMonday);
  return utcMid.toISOString().slice(0, 10);
}
