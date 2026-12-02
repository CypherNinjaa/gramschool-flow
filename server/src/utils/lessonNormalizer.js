const DEFAULT_DAY_NAMES = [
  { en: 'Monday', hi: 'सोमवार' },
  { en: 'Tuesday', hi: 'मंगलवार' },
  { en: 'Wednesday', hi: 'बुधवार' },
  { en: 'Thursday', hi: 'गुरुवार' },
  { en: 'Friday', hi: 'शुक्रवार' },
  { en: 'Saturday', hi: 'शनिवार' },
];

function normalizeBilingualString(val, fallbackEn = '', fallbackHi = '') {
  if (typeof val === 'string') {
    return { en: val, hi: val };
  }
  return {
    en: String(val?.en || fallbackEn || '').trim(),
    hi: String(val?.hi || fallbackHi || val?.en || fallbackEn || '').trim(),
  };
}

function normalizeBilingualList(val) {
  if (Array.isArray(val)) {
    const items = val.map((item) => String(item).trim()).filter(Boolean);
    return { en: items, hi: items };
  }
  const toArr = (v) => {
    if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
    if (typeof v === 'string' && v.trim()) return [v.trim()];
    return [];
  };
  return {
    en: toArr(val?.en),
    hi: toArr(val?.hi),
  };
}

/**
 * Normalize an array of day objects (e.g. from n8n AI output) to match LessonPlan day subdocuments.
 * @param {Array<any>} days
 */
export function normalizeLessonDays(days = []) {
  return days.slice(0, 6).map((day, idx) => {
    const fallbackDay = DEFAULT_DAY_NAMES[idx] || DEFAULT_DAY_NAMES[0];
    return {
      dayIndex: Number(day?.dayIndex) || idx + 1,
      dayName: normalizeBilingualString(day?.dayName, fallbackDay.en, fallbackDay.hi),
      topic: normalizeBilingualString(day?.topic, `Day ${idx + 1} Lesson`, `दिन ${idx + 1} पाठ`),
      objectives: normalizeBilingualList(day?.objectives),
      activities: normalizeBilingualList(day?.activities),
      teachingAids: normalizeBilingualList(day?.teachingAids),
      assessment: normalizeBilingualString(day?.assessment),
      homework: normalizeBilingualString(day?.homework),
      multiGradeTip: normalizeBilingualString(day?.multiGradeTip),
      durationMinutes: Number(day?.durationMinutes) || 40,
    };
  });
}
