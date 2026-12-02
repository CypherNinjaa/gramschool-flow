import type { BilingualText, BilingualValue, Language, LessonDay } from '../types/domain';

export function getBilingualList(
  value: BilingualValue | Array<BilingualText | string>,
  lang: Language
): string[] {
  if (!value) return [];
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : [];
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => getBilingualText(item, lang))
      .filter((text) => text.length > 0);
  }
  if (typeof value === 'object') {
    const rawPrimary = value[lang];
    if (Array.isArray(rawPrimary)) {
      const cleaned = rawPrimary.map((s) => String(s).trim()).filter(Boolean);
      if (cleaned.length > 0) return cleaned;
    } else if (typeof rawPrimary === 'string' && rawPrimary.trim()) {
      return [rawPrimary.trim()];
    }

    const fallback = value.en ?? value.hi;
    if (Array.isArray(fallback)) {
      return fallback.map((s) => String(s).trim()).filter(Boolean);
    }
    if (typeof fallback === 'string' && fallback.trim()) {
      return [fallback.trim()];
    }
  }
  return [];
}

export function getBilingualText(value: BilingualValue, lang: Language): string {
  if (!value) return '';
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) {
    return value.map((s) => String(s).trim()).filter(Boolean).join('; ');
  }
  const rawPrimary = value[lang];
  if (Array.isArray(rawPrimary)) {
    const joined = rawPrimary.map((s) => String(s).trim()).filter(Boolean).join('; ');
    if (joined) return joined;
  } else if (typeof rawPrimary === 'string' && rawPrimary.trim()) {
    return rawPrimary.trim();
  }

  const fallback = value.en ?? value.hi;
  if (Array.isArray(fallback)) {
    return fallback.map((s) => String(s).trim()).filter(Boolean).join('; ');
  }
  return typeof fallback === 'string' ? fallback.trim() : '';
}

export function normalizeLessonDayFields(day: LessonDay, lang: Language) {
  const topic = getBilingualText(day.topic ?? day.title, lang);
  const objectiveList = getBilingualList(day.objective ?? day.objectives, lang);
  const activityList = getBilingualList(day.activity ?? day.activities, lang);
  const aids = getBilingualList(day.localAids ?? day.teachingAids, lang);
  const multiGradeNote = getBilingualText(
    day.multiGradeNote ?? day.multiGradeTip,
    lang
  );
  const assessment = getBilingualText(day.assessment ?? day.homework, lang);

  return {
    topic,
    objective: objectiveList.join(' • '),
    objectiveList,
    activity: activityList.join(' • '),
    activityList,
    aids,
    multiGradeNote,
    assessment,
  };
}
