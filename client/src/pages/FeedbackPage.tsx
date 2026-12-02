import React, { useEffect, useMemo, useState } from 'react';
import { Check, Save, Star } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';
import { db } from '../db/database';
import { api } from '../services/api';
import { enqueueFeedbackMutation } from '../services/syncManager';
import type {
  ComprehensionLevel,
  FeedbackEntry,
  LessonPlan,
  Student,
} from '../types/domain';
import { getBilingualText } from '../utils/bilingual';
import { formatTimeShort } from '../utils/date';

const TAG_KEYS = [
  'visual_aid',
  'group_work',
  'extra_practice',
  'language_support',
  'parent_followup',
  'high_curiosity',
] as const;

const COMPREHENSION_LEVELS: Array<{
  value: ComprehensionLevel;
  labelKey: string;
  activeClass: string;
}> = [
  {
    value: 'low',
    labelKey: 'feedback.compLow',
    activeClass: 'bg-terracottaSoft text-terracotta border-terracotta/50',
  },
  {
    value: 'medium',
    labelKey: 'feedback.compMedium',
    activeClass: 'bg-marigoldSoft text-marigold border-marigold/50',
  },
  {
    value: 'high',
    labelKey: 'feedback.compHigh',
    activeClass: 'bg-riverSoft text-river border-river/50',
  },
];

export function FeedbackPage() {
  const { t } = useTranslation();
  const {
    classes,
    selectedClassId,
    setSelectedClassId,
    language,
    effectiveOnline,
    user,
  } = useApp();

  const activeClassId = selectedClassId || classes[0]?._id || '';

  const [lessonPlanId, setLessonPlanId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [engagementScore, setEngagementScore] = useState<number>(4);
  const [comprehensionLevel, setComprehensionLevel] =
    useState<ComprehensionLevel>('medium');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{
    type: 'offline' | 'synced';
    text: string;
  } | null>(null);

  const lessons =
    useLiveQuery(
      (): Promise<LessonPlan[]> =>
        activeClassId
          ? db.lessons.where('classId').equals(activeClassId).toArray()
          : Promise.resolve([] as LessonPlan[]),
      [activeClassId],
      [] as LessonPlan[]
    ) ?? [];

  const students =
    useLiveQuery(
      (): Promise<Student[]> =>
        activeClassId
          ? db.students.where('classId').equals(activeClassId).sortBy('rollNo')
          : Promise.resolve([] as Student[]),
      [activeClassId],
      [] as Student[]
    ) ?? [];

  const feedbackHistory =
    useLiveQuery(
      (): Promise<FeedbackEntry[]> =>
        activeClassId
          ? db.feedback.where('classId').equals(activeClassId).toArray()
          : Promise.resolve([] as FeedbackEntry[]),
      [activeClassId],
      [] as FeedbackEntry[]
    ) ?? [];

  useEffect(() => {
    setLessonPlanId('');
    setStudentId('');
  }, [activeClassId]);

  useEffect(() => {
    if (!effectiveOnline || !activeClassId) return;
    let cancelled = false;
    api
      .fetchFeedback({ classId: activeClassId })
      .then(async (res) => {
        if (cancelled || !Array.isArray(res.feedback)) return;
        for (const item of res.feedback) {
          if (item.clientMutationId) {
            await db.feedback.delete(`local-fb-${item.clientMutationId}`);
          }
          await db.feedback.put(item);
        }
      })
      .catch(() => {
        // Offline cache remains intact
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveOnline, activeClassId]);

  const sortedHistory = useMemo(
    () =>
      [...feedbackHistory].sort((a, b) =>
        (b.submittedAt || b.createdAt || '').localeCompare(
          a.submittedAt || a.createdAt || ''
        )
      ),
    [feedbackHistory]
  );

  const toggleTag = (tagKey: string) => {
    setSelectedTags((prev) =>
      prev.includes(tagKey) ? prev.filter((k) => k !== tagKey) : [...prev, tagKey]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClassId) return;
    setSubmitting(true);
    setNotice(null);

    try {
      const result = await enqueueFeedbackMutation({
        classId: activeClassId,
        studentId: studentId || undefined,
        lessonPlanId: lessonPlanId || undefined,
        language,
        engagementScore,
        comprehensionLevel,
        notes: notes.trim(),
        tags: selectedTags,
        schoolId: user?.schoolId,
        teacherId: user?._id,
      });

      setNotes('');
      setSelectedTags([]);
      setNotice({
        type: result.synced ? 'synced' : 'offline',
        text: result.synced
          ? t('feedback.savedSynced')
          : t('feedback.savedOffline'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-ink hi-leading">
          {t('feedback.title')}
        </h1>
        <p className="text-sm text-inkSecondary devanagari-safe">
          {t('feedback.subtitle')}
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm hi-leading ${
            notice.type === 'synced'
              ? 'bg-riverSoft border-river/25 text-blackboard'
              : 'bg-marigoldSoft border-marigold/30 text-ink'
          }`}
        >
          {notice.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="register-sheet p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="fb-class"
              className="block text-xs font-medium text-inkSecondary mb-1.5"
            >
              {t('feedback.classLabel')}
            </label>
            <select
              id="fb-class"
              value={activeClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm font-medium text-ink focus:border-blackboard focus:outline-none"
            >
              {classes.map((cls) => (
                <option key={cls._id} value={cls._id}>
                  {getBilingualText(cls.name, language)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="fb-lesson"
              className="block text-xs font-medium text-inkSecondary mb-1.5"
            >
              {t('feedback.lessonLabel')}
            </label>
            <select
              id="fb-lesson"
              value={lessonPlanId}
              onChange={(e) => setLessonPlanId(e.target.value)}
              className="w-full rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm font-medium text-ink focus:border-blackboard focus:outline-none"
            >
              <option value="">{t('feedback.lessonNone')}</option>
              {lessons.map((lesson) => (
                <option key={lesson._id} value={lesson._id}>
                  {getBilingualText(lesson.subject, language)} (
                  {lesson.weekStartDate.slice(0, 10)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="fb-student"
              className="block text-xs font-medium text-inkSecondary mb-1.5"
            >
              {t('feedback.studentLabel')}
            </label>
            <select
              id="fb-student"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm font-medium text-ink focus:border-blackboard focus:outline-none"
            >
              <option value="">{t('feedback.wholeClass')}</option>
              {students.map((st) => (
                <option key={st._id} value={st._id}>
                  {String(st.rollNo).padStart(2, '0')} {st.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 1-5 Engagement Rating */}
        <div className="space-y-2">
          <div className="text-sm font-medium text-ink">
            {t('feedback.engagementLabel')}
          </div>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((score) => {
              const active = engagementScore === score;
              return (
                <button
                  key={score}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setEngagementScore(score)}
                  className={`min-h-[48px] rounded-lg border font-mono text-sm font-medium tabular-num flex items-center justify-center gap-1.5 active:scale-[0.98] transition-colors duration-150 ${
                    active
                      ? 'bg-blackboard text-white border-blackboard'
                      : 'bg-chalk text-ink border-stoneRule hover:bg-raised'
                  }`}
                >
                  <span>{score}</span>
                  <Star className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
              );
            })}
          </div>
          <p className="text-xs text-inkSecondary hi-leading">
            {t(`feedback.engagementDescriptions.${engagementScore}`)}
          </p>
        </div>

        {/* Comprehension Level */}
        <div className="space-y-2">
          <div className="text-sm font-medium text-ink">
            {t('feedback.comprehensionLabel')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {COMPREHENSION_LEVELS.map((lvl) => {
              const active = comprehensionLevel === lvl.value;
              return (
                <button
                  key={lvl.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setComprehensionLevel(lvl.value)}
                  className={`min-h-[48px] rounded-lg border px-3 text-sm font-medium active:scale-[0.98] transition-colors duration-150 ${
                    active
                      ? lvl.activeClass
                      : 'bg-chalk text-ink border-stoneRule hover:bg-raised'
                  }`}
                >
                  {t(lvl.labelKey)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Classroom Tags */}
        <div className="space-y-2">
          <div className="text-sm font-medium text-ink">
            {t('feedback.tagsLabel')}
          </div>
          <div className="flex flex-wrap gap-2">
            {TAG_KEYS.map((tagKey) => {
              const selected = selectedTags.includes(tagKey);
              return (
                <button
                  key={tagKey}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleTag(tagKey)}
                  className={`min-h-[40px] rounded-lg border px-3 text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors duration-150 ${
                    selected
                      ? 'bg-raised border-blackboard text-ink font-medium'
                      : 'bg-chalk border-stoneRule text-inkSecondary hover:text-ink hover:bg-raised/60'
                  }`}
                >
                  {selected && <Check className="w-3.5 h-3.5 text-blackboard" strokeWidth={1.5} aria-hidden="true" />}
                  <span className="hi-leading">{t(`feedback.tags.${tagKey}`)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Teacher Notes */}
        <div>
          <label
            htmlFor="fb-notes"
            className="block text-sm font-medium text-ink mb-1.5"
          >
            {t('feedback.notesLabel')}
          </label>
          <textarea
            id="fb-notes"
            rows={3}
            required
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('feedback.notesPlaceholder')}
            className="w-full rounded-lg border border-stoneRule bg-chalk/60 px-3.5 py-3 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none devanagari-safe"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || !activeClassId}
          className={`w-full sm:w-auto h-12 rounded-lg px-6 font-medium text-sm text-white inline-flex items-center justify-center gap-2 active:scale-[0.99] transition-colors duration-150 disabled:opacity-60 ${
            effectiveOnline
              ? 'bg-blackboard hover:bg-blackboardSoft'
              : 'bg-marigold hover:bg-amber-800'
          }`}
        >
          <Save className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          <span>
            {effectiveOnline
              ? t('feedback.submitOnlineAction')
              : t('feedback.submitAction')}
          </span>
        </button>
      </form>

      {/* Quiet Recent Feedback List */}
      <section className="register-sheet overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stoneRule bg-paper">
          <h2 className="text-base font-medium text-ink hi-leading">
            {t('feedback.recentHeading')}
          </h2>
        </div>

        {sortedHistory.length > 0 ? (
          <div className="register-row-divider">
            {sortedHistory.slice(0, 10).map((entry) => {
              const timestamp = entry.submittedAt || entry.createdAt || '';
              return (
                <div key={entry._id} className="p-4 sm:p-5 space-y-2.5 bg-paper devanagari-safe">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-raised text-ink tabular-num">
                        {t('feedback.scoreLabel', { score: entry.engagementScore })}
                      </span>
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-riverSoft text-river">
                        {entry.comprehensionLevel === 'high'
                          ? t('feedback.compHigh')
                          : entry.comprehensionLevel === 'low'
                          ? t('feedback.compLow')
                          : t('feedback.compMedium')}
                      </span>
                    </div>
                    {timestamp && (
                      <span className="font-mono text-xs text-mutedStone tabular-num">
                        {formatTimeShort(timestamp, language)}
                      </span>
                    )}
                  </div>

                  <p className="text-sm sm:text-base text-ink">{entry.notes}</p>

                  {entry.tags && entry.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {entry.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-stoneRule bg-chalk px-2 py-0.5 text-xs text-inkSecondary"
                        >
                          {t(`feedback.tags.${tag}`, { defaultValue: tag })}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-5 text-sm text-inkSecondary hi-leading">
            {t('feedback.emptyHistory')}
          </div>
        )}
      </section>
    </div>
  );
}
