import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Plus,
  Printer,
  X,
} from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';
import { db } from '../db/database';
import { api, ApiError, OfflineError } from '../services/api';
import { enqueueLessonStatusMutation } from '../services/syncManager';
import type { BilingualText, LessonPlan, LessonStatus } from '../types/domain';
import { getBilingualText, normalizeLessonDayFields } from '../utils/bilingual';
import {
  formatReadableDate,
  getWeekStartMonday,
  shiftDateDays,
} from '../utils/date';

interface SubjectPreset {
  id: string;
  subject: BilingualText;
  defaultUnit: BilingualText;
}

const SUBJECT_PRESETS: SubjectPreset[] = [
  {
    id: 'math',
    subject: { en: 'Mathematics', hi: 'गणित' },
    defaultUnit: {
      en: 'Number Operations & Place Value',
      hi: 'संख्या संक्रियाएं और स्थानीय मान',
    },
  },
  {
    id: 'hindi',
    subject: { en: 'Hindi Language', hi: 'हिन्दी भाषा' },
    defaultUnit: {
      en: 'Story Comprehension & Matra Practice',
      hi: 'कहानी पठन और मात्रा अभ्यास',
    },
  },
  {
    id: 'evs',
    subject: { en: 'Environmental Studies', hi: 'पर्यावरण अध्ययन' },
    defaultUnit: {
      en: 'Local Water Sources, Crops & Hygiene',
      hi: 'स्थानीय जल स्रोत, फसलें और स्वच्छता',
    },
  },
  {
    id: 'english',
    subject: { en: 'English', hi: 'अंग्रेज़ी' },
    defaultUnit: {
      en: 'Everyday Vocabulary & Simple Sentences',
      hi: 'दैनिक शब्दावली और सरल वाक्य',
    },
  },
];

export function LessonsPage() {
  const { t } = useTranslation();
  const {
    classes,
    selectedClassId,
    setSelectedClassId,
    language,
    effectiveOnline,
  } = useApp();

  const [weekStartDate, setWeekStartDate] = useState<string>(() =>
    getWeekStartMonday()
  );
  const [statusNotice, setStatusNotice] = useState<{
    type: 'info' | 'warning';
    text: string;
  } | null>(null);

  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [presetId, setPresetId] = useState('math');
  const [subjectEn, setSubjectEn] = useState(SUBJECT_PRESETS[0].subject.en);
  const [subjectHi, setSubjectHi] = useState(SUBJECT_PRESETS[0].subject.hi);
  const [unitEn, setUnitEn] = useState(SUBJECT_PRESETS[0].defaultUnit.en);
  const [unitHi, setUnitHi] = useState(SUBJECT_PRESETS[0].defaultUnit.hi);
  const [focusNotes, setFocusNotes] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const activeClassId = selectedClassId || classes[0]?._id || '';
  const activeClass = useMemo(
    () => classes.find((c) => c._id === activeClassId),
    [classes, activeClassId]
  );

  const lessonsInClass =
    useLiveQuery(
      (): Promise<LessonPlan[]> =>
        activeClassId
          ? db.lessons.where('classId').equals(activeClassId).toArray()
          : Promise.resolve([] as LessonPlan[]),
      [activeClassId],
      [] as LessonPlan[]
    ) ?? [];

  const pendingLessonIds = useLiveQuery(
    async () => {
      const items = await db.outbox.where('entity').equals('lessonStatus').toArray();
      return new Set(
        items.map((item) =>
          String(item.payload.lessonPlanId || item.payload.lessonId || '')
        )
      );
    },
    [],
    new Set<string>()
  );

  useEffect(() => {
    if (!effectiveOnline || !activeClassId) return;
    let cancelled = false;
    api
      .fetchLessons({ classId: activeClassId, weekStartDate })
      .then(async (res) => {
        if (cancelled || !Array.isArray(res.lessons)) return;
        for (const plan of res.lessons) {
          if (!pendingLessonIds?.has(plan._id)) {
            await db.lessons.put(plan);
          }
        }
      })
      .catch(() => {
        // Offline cache remains intact
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveOnline, activeClassId, weekStartDate, pendingLessonIds]);

  const weekLessons = useMemo(
    () =>
      lessonsInClass.filter(
        (plan) => plan.weekStartDate.slice(0, 10) === weekStartDate
      ),
    [lessonsInClass, weekStartDate]
  );

  const handlePresetChange = (nextId: string) => {
    setPresetId(nextId);
    const preset = SUBJECT_PRESETS.find((p) => p.id === nextId);
    if (preset) {
      setSubjectEn(preset.subject.en);
      setSubjectHi(preset.subject.hi);
      setUnitEn(preset.defaultUnit.en);
      setUnitHi(preset.defaultUnit.hi);
    }
  };

  const handleAdvanceStatus = async (lesson: LessonPlan, nextStatus: LessonStatus) => {
    setStatusNotice(null);
    const result = await enqueueLessonStatusMutation({ lesson, nextStatus });
    if (result.monotonicBlocked) {
      setStatusNotice({
        type: 'warning',
        text: t('lessons.monotonicNotice'),
      });
      return;
    }
    setStatusNotice({
      type: 'info',
      text: result.synced
        ? t('lessons.statusUpdatedSynced')
        : t('lessons.statusUpdatedOffline'),
    });
  };

  const handleGeneratePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClassId) return;
    setGenerateError(null);

    if (!effectiveOnline) {
      setGenerateError(t('lessons.offlineGenerateError'));
      return;
    }

    setGenerating(true);
    try {
      const res = await api.generateLesson({
        classId: activeClassId,
        weekStartDate,
        subject: { en: subjectEn.trim(), hi: subjectHi.trim() },
        curriculumUnit: { en: unitEn.trim(), hi: unitHi.trim() },
        focusNotes: focusNotes.trim() || undefined,
      });
      if (res.lesson) {
        await db.lessons.put(res.lesson);
      }
      setShowGenerateModal(false);
      setFocusNotes('');
    } catch (err) {
      if (err instanceof OfflineError) {
        setGenerateError(t('lessons.offlineGenerateError'));
      } else if (err instanceof ApiError) {
        setGenerateError(err.message);
      } else {
        setGenerateError(t('common.errorGeneric'));
      }
    } finally {
      setGenerating(false);
    }
  };

  const dayNames = t('lessons.days', { returnObjects: true }) as string[];

  const getStatusLabel = (status: LessonStatus) => {
    if (status === 'draft') return t('lessons.statusDraft');
    if (status === 'scheduled') return t('lessons.statusScheduled');
    if (status === 'in_progress') return t('lessons.statusInProgress');
    return t('lessons.statusCompleted');
  };

  const getNextAction = (
    status: LessonStatus
  ): { next: LessonStatus; label: string } | null => {
    if (status === 'draft') {
      return { next: 'scheduled', label: t('lessons.advanceScheduled') };
    }
    if (status === 'scheduled') {
      return { next: 'in_progress', label: t('lessons.advanceInProgress') };
    }
    if (status === 'in_progress') {
      return { next: 'completed', label: t('lessons.advanceCompleted') };
    }
    return null;
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-ink hi-leading">
            {t('lessons.title')}
          </h1>
          <p className="text-sm text-inkSecondary devanagari-safe">
            {t('lessons.subtitle')}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border border-stoneRule bg-paper px-3.5 h-11 text-sm font-medium text-ink hover:bg-raised transition-colors duration-150"
          >
            <Printer className="w-4 h-4 text-mutedStone" strokeWidth={1.5} aria-hidden="true" />
            <span>{t('lessons.printPlan')}</span>
          </button>

          <button
            type="button"
            disabled={!activeClassId}
            onClick={() => {
              setGenerateError(null);
              setShowGenerateModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-blackboard text-white px-4 h-11 text-sm font-medium hover:bg-blackboardSoft transition-colors duration-150 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>{t('lessons.generatePlan')}</span>
          </button>
        </div>
      </div>

      {/* Class & Week Controls */}
      <div className="no-print register-sheet p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label
              htmlFor="lessons-class-select"
              className="block text-xs font-medium text-inkSecondary mb-1.5"
            >
              {t('lessons.classLabel')}
            </label>
            <select
              id="lessons-class-select"
              value={activeClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="min-w-[220px] rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm font-medium text-ink focus:border-blackboard focus:outline-none"
            >
              {classes.map((cls) => (
                <option key={cls._id} value={cls._id}>
                  {getBilingualText(cls.name, language)}
                </option>
              ))}
            </select>
          </div>

          {activeClass?.isMultiGrade && (
            <span className="font-mono text-xs px-2.5 py-1.5 rounded-md border border-stoneRule bg-raised text-inkSecondary">
              {t('lessons.multiGradeTag')} ({activeClass.gradesCovered.join(', ')})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-label={t('lessons.prevWeek')}
            onClick={() => setWeekStartDate((w) => shiftDateDays(w, -7))}
            className="h-11 w-11 rounded-lg border border-stoneRule bg-chalk flex items-center justify-center text-inkSecondary hover:text-ink hover:bg-raised transition-colors duration-150"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
          </button>

          <div className="px-3.5 h-11 rounded-lg border border-stoneRule bg-paper text-sm font-medium text-ink inline-flex items-center gap-2">
            <Calendar className="w-4 h-4 text-mutedStone" strokeWidth={1.5} aria-hidden="true" />
            <span>
              {t('lessons.weekOf', {
                date: formatReadableDate(weekStartDate, language, false),
              })}
            </span>
          </div>

          <button
            type="button"
            aria-label={t('lessons.nextWeek')}
            onClick={() => setWeekStartDate((w) => shiftDateDays(w, 7))}
            className="h-11 w-11 rounded-lg border border-stoneRule bg-chalk flex items-center justify-center text-inkSecondary hover:text-ink hover:bg-raised transition-colors duration-150"
          >
            <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={() => setWeekStartDate(getWeekStartMonday())}
            className="h-11 rounded-lg border border-stoneRule bg-paper px-3.5 text-sm font-medium text-ink hover:bg-raised transition-colors duration-150"
          >
            {t('lessons.thisWeek')}
          </button>
        </div>
      </div>

      {statusNotice && (
        <div
          role="status"
          className={`no-print rounded-xl border px-4 py-3 text-sm hi-leading ${
            statusNotice.type === 'warning'
              ? 'bg-terracottaSoft border-terracotta/25 text-terracotta'
              : 'bg-riverSoft border-river/25 text-blackboard'
          }`}
        >
          {statusNotice.text}
        </div>
      )}

      {/* Weekly Lesson Schedules */}
      {weekLessons.length > 0 ? (
        <div className="space-y-6">
          {weekLessons.map((plan) => {
            const nextAction = getNextAction(plan.status);
            const sourceText =
              plan.generatedBy === 'n8n-agent'
                ? t('lessons.sourceN8n')
                : plan.generatedBy === 'template'
                ? t('lessons.sourceTemplate')
                : t('lessons.sourceManual');

            return (
              <section key={plan._id} className="register-sheet ledger-accent overflow-hidden">
                {/* Quiet Paper Plan Header */}
                <div className="px-5 py-4 border-b border-stoneRule flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-paper">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-xl font-medium text-ink hi-leading">
                        {getBilingualText(plan.subject, language)}
                      </h2>
                      <span className="font-mono text-xs text-mutedStone">
                        {sourceText}
                      </span>
                    </div>
                    {plan.curriculumUnit && (
                      <p className="text-sm text-inkSecondary devanagari-safe">
                        {getBilingualText(plan.curriculumUnit, language)}
                      </p>
                    )}
                  </div>

                  <div className="no-print flex flex-wrap items-center gap-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-xs ${
                        plan.status === 'completed'
                          ? 'bg-riverSoft text-river'
                          : plan.status === 'in_progress'
                          ? 'bg-marigoldSoft text-marigold'
                          : 'bg-raised text-inkSecondary'
                      }`}
                    >
                      {plan.status === 'completed' && (
                        <Lock className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                      )}
                      <span>{getStatusLabel(plan.status)}</span>
                    </span>

                    {nextAction ? (
                      <button
                        type="button"
                        onClick={() => void handleAdvanceStatus(plan, nextAction.next)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blackboard text-white px-4 h-10 text-sm font-medium hover:bg-blackboardSoft transition-colors duration-150"
                      >
                        <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                        <span>{nextAction.label}</span>
                      </button>
                    ) : (
                      <span className="font-mono text-xs text-mutedStone px-1">
                        {t('lessons.completedLocked')}
                      </span>
                    )}
                  </div>
                </div>

                {/* Mon-Sat Schedule Grid */}
                <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {(plan.days || []).map((day, index) => {
                    const normalized = normalizeLessonDayFields(day, language);
                    const fallbackDayLabel = Array.isArray(dayNames)
                      ? dayNames[index] || `Day ${index + 1}`
                      : `Day ${index + 1}`;
                    const dayTitle =
                      getBilingualText(day.dayLabel ?? day.dayName, language) ||
                      day.dayOfWeek ||
                      fallbackDayLabel;

                    return (
                      <article
                        key={index}
                        className="rounded-lg border border-stoneRule bg-chalk/60 p-4 space-y-3 devanagari-safe"
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-stoneRule pb-2">
                          <h3 className="font-medium text-ink text-sm sm:text-base">
                            {dayTitle}
                          </h3>
                          {day.durationMinutes && (
                            <span className="font-mono text-xs text-mutedStone tabular-num">
                              {day.durationMinutes} min
                            </span>
                          )}
                        </div>

                        {normalized.topic && (
                          <div>
                            <div className="text-xs text-mutedStone">
                              {t('lessons.topicLabel')}
                            </div>
                            <div className="text-sm font-medium text-ink mt-0.5">
                              {normalized.topic}
                            </div>
                          </div>
                        )}

                        {normalized.objectiveList.length > 0 && (
                          <div>
                            <div className="text-xs text-mutedStone">
                              {t('lessons.objectiveLabel')}
                            </div>
                            {normalized.objectiveList.length === 1 ? (
                              <p className="text-sm text-inkSecondary mt-0.5">
                                {normalized.objectiveList[0]}
                              </p>
                            ) : (
                              <ul className="list-disc pl-4 space-y-1 text-sm text-inkSecondary mt-0.5">
                                {normalized.objectiveList.map((objText, oIdx) => (
                                  <li key={oIdx}>{objText}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}

                        {normalized.activityList.length > 0 && (
                          <div>
                            <div className="text-xs text-mutedStone">
                              {t('lessons.activityLabel')}
                            </div>
                            {normalized.activityList.length === 1 ? (
                              <p className="text-sm text-inkSecondary mt-0.5">
                                {normalized.activityList[0]}
                              </p>
                            ) : (
                              <ul className="list-disc pl-4 space-y-1 text-sm text-inkSecondary mt-0.5">
                                {normalized.activityList.map((actText, aIdx) => (
                                  <li key={aIdx}>{actText}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}

                        {normalized.aids.length > 0 && (
                          <div>
                            <div className="text-xs text-mutedStone mb-1">
                              {t('lessons.aidsLabel')}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {normalized.aids.map((aid, aidIdx) => (
                                <span
                                  key={aidIdx}
                                  className="inline-block rounded-md border border-stoneRule bg-paper px-2 py-0.5 text-xs text-inkSecondary"
                                >
                                  {aid}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {normalized.multiGradeNote && (
                          <div className="rounded-md bg-marigoldSoft/70 border border-marigold/20 px-2.5 py-2 text-xs text-inkSecondary">
                            <span className="font-medium text-ink">
                              {t('lessons.multiGradeTip')}:{' '}
                            </span>
                            {normalized.multiGradeNote}
                          </div>
                        )}

                        {normalized.assessment && (
                          <div className="text-xs text-inkSecondary pt-2 border-t border-stoneRule/80">
                            <span className="font-medium text-ink">
                              {t('lessons.assessmentLabel')}:{' '}
                            </span>
                            {normalized.assessment}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="register-sheet p-6 sm:p-8 space-y-4">
          <div className="w-10 h-10 rounded-lg bg-raised border border-stoneRule flex items-center justify-center text-inkSecondary">
            <BookOpen className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <div className="space-y-1 max-w-lg">
            <h2 className="text-lg font-medium text-ink hi-leading">
              {t('lessons.noPlansTitle')}
            </h2>
            <p className="text-sm text-inkSecondary devanagari-safe">
              {t('lessons.noPlansBody')}
            </p>
          </div>
          <button
            type="button"
            disabled={!activeClassId}
            onClick={() => setShowGenerateModal(true)}
            className="no-print inline-flex items-center gap-2 rounded-lg bg-blackboard text-white px-4 h-12 text-sm font-medium hover:bg-blackboardSoft transition-colors duration-150"
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>{t('lessons.generatePlan')}</span>
          </button>
        </div>
      )}

      {/* Generate Weekly Plan Modal */}
      {showGenerateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="generate-modal-title"
          className="no-print fixed inset-0 z-50 bg-ink/40 p-4 flex items-center justify-center overflow-y-auto"
        >
          <div className="w-full max-w-lg rounded-2xl border border-stoneRule bg-paper p-6 space-y-5 my-auto shadow-[0_8px_24px_rgba(31,27,22,0.08)]">
            <div className="flex items-start justify-between gap-3 border-b border-stoneRule pb-3">
              <div>
                <h2
                  id="generate-modal-title"
                  className="text-lg font-medium text-ink hi-leading"
                >
                  {t('lessons.modalTitle')}
                </h2>
                <p className="text-xs sm:text-sm text-inkSecondary mt-0.5 devanagari-safe">
                  {t('lessons.modalSubtitle')}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={() => setShowGenerateModal(false)}
                className="h-9 w-9 rounded-lg border border-stoneRule flex items-center justify-center text-inkSecondary hover:text-ink hover:bg-raised transition-colors duration-150"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            {generateError && (
              <div
                role="alert"
                className="rounded-lg border border-terracotta/25 bg-terracottaSoft px-3.5 py-2.5 text-sm text-terracotta hi-leading"
              >
                {generateError}
              </div>
            )}

            <form onSubmit={handleGeneratePlan} className="space-y-4">
              <div>
                <label
                  htmlFor="preset-subject"
                  className="block text-sm font-medium text-ink mb-1.5"
                >
                  {t('lessons.presetSubjectLabel')}
                </label>
                <select
                  id="preset-subject"
                  value={presetId}
                  onChange={(e) => handlePresetChange(e.target.value)}
                  className="w-full rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:outline-none"
                >
                  {SUBJECT_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {getBilingualText(preset.subject, language)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="subject-en"
                    className="block text-xs font-medium text-inkSecondary mb-1"
                  >
                    {t('lessons.subjectEnLabel')}
                  </label>
                  <input
                    id="subject-en"
                    type="text"
                    required
                    value={subjectEn}
                    onChange={(e) => setSubjectEn(e.target.value)}
                    className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="subject-hi"
                    className="block text-xs font-medium text-inkSecondary mb-1"
                  >
                    {t('lessons.subjectHiLabel')}
                  </label>
                  <input
                    id="subject-hi"
                    type="text"
                    required
                    value={subjectHi}
                    onChange={(e) => setSubjectHi(e.target.value)}
                    className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="unit-en"
                    className="block text-xs font-medium text-inkSecondary mb-1"
                  >
                    {t('lessons.unitEnLabel')}
                  </label>
                  <input
                    id="unit-en"
                    type="text"
                    required
                    value={unitEn}
                    onChange={(e) => setUnitEn(e.target.value)}
                    className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="unit-hi"
                    className="block text-xs font-medium text-inkSecondary mb-1"
                  >
                    {t('lessons.unitHiLabel')}
                  </label>
                  <input
                    id="unit-hi"
                    type="text"
                    required
                    value={unitHi}
                    onChange={(e) => setUnitHi(e.target.value)}
                    className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="focus-notes"
                  className="block text-sm font-medium text-ink mb-1.5"
                >
                  {t('lessons.focusNotesLabel')}
                </label>
                <textarea
                  id="focus-notes"
                  rows={2}
                  value={focusNotes}
                  onChange={(e) => setFocusNotes(e.target.value)}
                  placeholder={t('lessons.focusPlaceholder')}
                  className="w-full rounded-lg border border-stoneRule bg-chalk/60 px-3 py-2.5 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none devanagari-safe"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowGenerateModal(false)}
                  className="h-12 rounded-lg border border-stoneRule bg-chalk px-4 text-sm font-medium text-ink hover:bg-raised transition-colors duration-150"
                >
                  {t('lessons.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={generating}
                  className="h-12 rounded-lg bg-blackboard text-white px-5 text-sm font-medium hover:bg-blackboardSoft transition-colors duration-150 disabled:opacity-60"
                >
                  {generating ? t('lessons.generating') : t('lessons.generateSubmit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
