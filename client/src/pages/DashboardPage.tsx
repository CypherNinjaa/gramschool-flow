import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  ClipboardCheck,
  LogOut,
  MessageSquarePlus,
  RefreshCw,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';
import { db } from '../db/database';
import { api } from '../services/api';
import type {
  AttendanceRecord,
  AttendanceReport,
  LessonPlan,
  Student,
} from '../types/domain';
import {
  computeLocalAttendanceReport,
  normalizeServerAttendanceReport,
} from '../utils/attendanceAnalytics';
import { getBilingualText, normalizeLessonDayFields } from '../utils/bilingual';
import {
  formatNumber,
  formatReadableDate,
  getTodayDayIndexMonToSat,
  getWeekStartMonday,
  toLocalISODate,
} from '../utils/date';

export function DashboardPage() {
  const { t } = useTranslation();
  const {
    user,
    classes,
    selectedClassId,
    setSelectedClassId,
    language,
    effectiveOnline,
    pendingOutboxCount,
    unreadNotificationsCount,
    triggerSync,
    isSyncing,
    logout,
  } = useApp();

  const todayIso = toLocalISODate();
  const thisWeekMonday = getWeekStartMonday(todayIso);
  const todayDayIndex = getTodayDayIndexMonToSat();

  const activeClass = useMemo(
    () => classes.find((c) => c._id === selectedClassId) ?? classes[0],
    [classes, selectedClassId]
  );

  const studentsInClass =
    useLiveQuery(
      (): Promise<Student[]> =>
        activeClass
          ? db.students.where('classId').equals(activeClass._id).toArray()
          : Promise.resolve([] as Student[]),
      [activeClass?._id],
      [] as Student[]
    ) ?? [];

  const todayAttendance = useLiveQuery(
    (): Promise<AttendanceRecord | undefined> =>
      activeClass
        ? db.attendance
            .where('[classId+date]')
            .equals([activeClass._id, todayIso])
            .first()
        : Promise.resolve(undefined),
    [activeClass?._id, todayIso],
    undefined as AttendanceRecord | undefined
  );

  const currentLessons =
    useLiveQuery(
      (): Promise<LessonPlan[]> =>
        activeClass
          ? db.lessons.where('classId').equals(activeClass._id).toArray()
          : Promise.resolve([] as LessonPlan[]),
      [activeClass?._id],
      [] as LessonPlan[]
    ) ?? [];

  const allAttendance = useLiveQuery(() => db.attendance.toArray(), [], []) ?? [];
  const allStudents = useLiveQuery(() => db.students.toArray(), [], []) ?? [];

  const [serverReport, setServerReport] = useState<AttendanceReport | null>(null);

  useEffect(() => {
    if (!effectiveOnline || !user?.schoolId) return;
    let cancelled = false;
    api
      .fetchAttendanceReport({ schoolId: user.schoolId, days: 7 })
      .then((res) => {
        if (!cancelled) setServerReport(res);
      })
      .catch(() => {
        // Offline fallback handles local report cleanly
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveOnline, user?.schoolId]);

  const localReport = useMemo(
    () => computeLocalAttendanceReport(allAttendance, classes, allStudents, 7),
    [allAttendance, classes, allStudents]
  );

  const normalizedServerReport = useMemo(
    () =>
      serverReport
        ? normalizeServerAttendanceReport(serverReport, localReport)
        : null,
    [serverReport, localReport]
  );

  const chronicCount =
    normalizedServerReport?.chronicAbsentees.length ??
    localReport.chronicAbsentees.length;

  const activeWeekLesson = useMemo(() => {
    if (currentLessons.length === 0) return undefined;
    const exactWeek = currentLessons.find(
      (l) => l.weekStartDate.slice(0, 10) === thisWeekMonday
    );
    if (exactWeek) return exactWeek;
    return [...currentLessons].sort((a, b) =>
      b.weekStartDate.localeCompare(a.weekStartDate)
    )[0];
  }, [currentLessons, thisWeekMonday]);

  const todaysDayPlan = useMemo(() => {
    if (!activeWeekLesson?.days?.length) return undefined;
    return activeWeekLesson.days[todayDayIndex] ?? activeWeekLesson.days[0];
  }, [activeWeekLesson, todayDayIndex]);

  const todayNormalized = todaysDayPlan
    ? normalizeLessonDayFields(todaysDayPlan, language)
    : null;

  const presentCount = useMemo(() => {
    if (!todayAttendance) return 0;
    if (todayAttendance.summary) return todayAttendance.summary.present;
    return todayAttendance.entries.filter((e) => e.status === 'present').length;
  }, [todayAttendance]);

  const absentCount = useMemo(() => {
    if (!todayAttendance) return 0;
    if (todayAttendance.summary) return todayAttendance.summary.absent;
    return todayAttendance.entries.filter((e) => e.status === 'absent').length;
  }, [todayAttendance]);

  const lateCount = useMemo(() => {
    if (!todayAttendance) return 0;
    if (todayAttendance.summary) return todayAttendance.summary.late;
    return todayAttendance.entries.filter((e) => e.status === 'late').length;
  }, [todayAttendance]);

  const totalRosterCount =
    todayAttendance?.summary?.total ??
    todayAttendance?.entries?.length ??
    studentsInClass.length;

  const dayNames = t('lessons.days', { returnObjects: true }) as string[];
  const todayDayName = Array.isArray(dayNames)
    ? dayNames[todayDayIndex] || ''
    : '';

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Context Header + Class Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-ink hi-leading">
            {t('dashboard.greeting')}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-inkSecondary hi-leading">
            <span>{formatReadableDate(todayIso, language, true)}</span>
            {user?.name && (
              <>
                <span className="text-stoneRule" aria-hidden="true">/</span>
                <span>{user.name}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {classes.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {activeClass?.isMultiGrade && (
                <span className="font-mono text-xs px-2.5 py-1 rounded-md border border-stoneRule bg-raised text-inkSecondary">
                  {t('dashboard.multiGradeBadge')} ({activeClass.gradesCovered.join(', ')})
                </span>
              )}
              <select
                id="dashboard-class-select"
                aria-label={t('dashboard.activeClassLabel')}
                value={activeClass?._id || ''}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="min-w-[200px] sm:min-w-[240px] rounded-lg border border-stoneRule bg-paper px-3.5 text-sm font-medium text-ink focus:border-blackboard focus:outline-none"
              >
                {classes.map((cls) => (
                  <option key={cls._id} value={cls._id}>
                    {getBilingualText(cls.name, language)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={() => void logout()}
            aria-label={t('auth.signOut')}
            className="md:hidden inline-flex items-center justify-center rounded-lg border border-stoneRule bg-paper w-12 h-12 text-inkSecondary hover:text-terracotta transition-colors duration-150 shrink-0"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </div>

      {classes.length === 0 && (
        <div className="register-sheet p-5 text-sm text-inkSecondary">
          {t('common.noClasses')}
        </div>
      )}

      {/* Asymmetric Primary Grid: 8 cols Register + Lesson | 4 cols Follow-Up + Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Today's Roll Call Card */}
          <section className="register-sheet p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stoneRule pb-4">
              <div>
                <h2 className="text-lg font-medium text-ink hi-leading">
                  {t('dashboard.todayRollCall')}
                </h2>
                {activeClass && (
                  <p className="text-sm text-inkSecondary hi-leading">
                    {getBilingualText(activeClass.name, language)}
                  </p>
                )}
              </div>

              <Link
                to="/attendance"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blackboard text-white px-4 h-12 text-sm font-medium hover:bg-blackboardSoft transition-colors duration-150"
              >
                <ClipboardCheck className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                <span>
                  {todayAttendance
                    ? t('dashboard.updateRegister')
                    : t('dashboard.openRegister')}
                </span>
              </Link>
            </div>

            {todayAttendance ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-lg border border-stoneRule bg-chalk p-4">
                    <div className="text-xs text-mutedStone">
                      {t('attendance.summaryPresent')}
                    </div>
                    <div className="text-2xl sm:text-3xl font-medium text-river mt-1 tabular-num">
                      {formatNumber(presentCount, language)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-stoneRule bg-chalk p-4">
                    <div className="text-xs text-mutedStone">
                      {t('attendance.summaryAbsent')}
                    </div>
                    <div className="text-2xl sm:text-3xl font-medium text-terracotta mt-1 tabular-num">
                      {formatNumber(absentCount, language)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-stoneRule bg-chalk p-4">
                    <div className="text-xs text-mutedStone">
                      {t('attendance.summaryLate')}
                    </div>
                    <div className="text-2xl sm:text-3xl font-medium text-marigold mt-1 tabular-num">
                      {formatNumber(lateCount, language)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-stoneRule bg-chalk p-4">
                    <div className="text-xs text-mutedStone">
                      {t('attendance.summaryTotal')}
                    </div>
                    <div className="text-2xl sm:text-3xl font-medium text-ink mt-1 tabular-num">
                      {formatNumber(totalRosterCount, language)}
                    </div>
                  </div>
                </div>
                <p className="text-sm text-inkSecondary hi-leading">
                  {t('dashboard.markedSummary', {
                    present: formatNumber(presentCount, language),
                    total: formatNumber(totalRosterCount, language),
                  })}
                </p>
              </div>
            ) : (
              <div className="py-2">
                <p className="text-sm text-inkSecondary hi-leading">
                  {t('dashboard.notMarkedYet')} ({formatNumber(studentsInClass.length, language)}{' '}
                  {t('attendance.summaryTotal')})
                </p>
              </div>
            )}
          </section>

          {/* Today's Lesson Objective Card */}
          <section className="register-sheet ledger-accent p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stoneRule pb-4">
              <div>
                <h2 className="text-lg font-medium text-ink hi-leading">
                  {t('dashboard.todaysLessonHeading')}
                </h2>
                {activeWeekLesson && (
                  <p className="text-sm text-inkSecondary hi-leading">
                    {getBilingualText(activeWeekLesson.subject, language)}
                    {todayDayName ? ` — ${todayDayName}` : ''}
                  </p>
                )}
              </div>
              <Link
                to="/lessons"
                className="inline-flex items-center justify-center rounded-lg border border-stoneRule bg-chalk px-3.5 h-10 text-xs sm:text-sm font-medium text-ink hover:bg-raised transition-colors duration-150"
              >
                {activeWeekLesson
                  ? t('dashboard.viewFullSchedule')
                  : t('dashboard.generateLessonShortcut')}
              </Link>
            </div>

            {activeWeekLesson && todayNormalized ? (
              <div className="space-y-4 devanagari-safe">
                {todayNormalized.topic && (
                  <div>
                    <div className="text-xs text-mutedStone">
                      {t('lessons.topicLabel')}
                    </div>
                    <div className="text-base font-medium text-ink mt-0.5">
                      {todayNormalized.topic}
                    </div>
                  </div>
                )}

                {todayNormalized.objectiveList.length > 0 && (
                  <div>
                    <div className="text-xs text-mutedStone">
                      {t('lessons.objectiveLabel')}
                    </div>
                    {todayNormalized.objectiveList.length === 1 ? (
                      <p className="text-sm sm:text-base text-inkSecondary mt-1">
                        {todayNormalized.objectiveList[0]}
                      </p>
                    ) : (
                      <ul className="list-disc pl-5 space-y-1 text-sm sm:text-base text-inkSecondary mt-1">
                        {todayNormalized.objectiveList.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {todayNormalized.aids.length > 0 && (
                  <div>
                    <div className="text-xs text-mutedStone mb-1.5">
                      {t('lessons.aidsLabel')}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {todayNormalized.aids.map((aid, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center rounded-md border border-stoneRule bg-raised/70 px-2.5 py-1 text-xs text-inkSecondary"
                        >
                          {aid}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-1 space-y-3">
                <p className="text-sm text-inkSecondary hi-leading">
                  {t('dashboard.noLessonPlan')}
                </p>
                <Link
                  to="/lessons"
                  className="inline-flex items-center gap-2 rounded-lg bg-blackboard text-white px-4 h-12 text-sm font-medium hover:bg-blackboardSoft transition-colors duration-150"
                >
                  <BookOpen className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>{t('dashboard.generateLessonShortcut')}</span>
                </Link>
              </div>
            )}
          </section>
        </div>

        {/* Right 4 Columns: Follow-Up & Quick Links */}
        <div className="lg:col-span-4 space-y-5">
          {chronicCount > 0 && (
            <div className="register-sheet p-5 space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-terracotta shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-medium text-ink hi-leading">
                  {t('dashboard.chronicAlertHeading')}
                </h2>
              </div>
              <p className="text-sm text-inkSecondary hi-leading">
                {t('dashboard.chronicAlertBody', { count: chronicCount })}
              </p>
              <Link
                to="/analytics"
                className="inline-flex w-full items-center justify-center rounded-lg border border-terracotta/30 bg-terracottaSoft text-terracotta px-4 h-11 text-sm font-medium hover:bg-terracotta hover:text-white transition-colors duration-150"
              >
                {t('dashboard.reviewAbsentees')}
              </Link>
            </div>
          )}

          {pendingOutboxCount > 0 && (
            <div className="register-sheet p-5 space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-marigold shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-medium text-ink hi-leading">
                  {t('dashboard.pendingQueueHeading')}
                </h2>
              </div>
              <p className="text-sm text-inkSecondary hi-leading">
                {t('dashboard.pendingQueueBody', { count: pendingOutboxCount })}
              </p>
              {effectiveOnline && (
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={() => void triggerSync()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blackboard text-white px-4 h-11 text-sm font-medium hover:bg-blackboardSoft transition-colors duration-150 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`}
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>{t('connectivity.syncAction', { count: pendingOutboxCount })}</span>
                </button>
              )}
            </div>
          )}

          {/* Classroom Tasks List */}
          <section className="register-sheet overflow-hidden">
            <div className="px-4 py-3 border-b border-stoneRule bg-chalk/50">
              <h2 className="text-sm font-medium text-ink hi-leading">
                {t('dashboard.quickActionsHeading')}
              </h2>
            </div>
            <div className="divide-y divide-stoneRule">
              <Link
                to="/feedback"
                className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-raised/60 transition-colors duration-150"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-5 flex items-center justify-center shrink-0 text-mutedStone">
                    <MessageSquarePlus className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <span className="text-sm font-medium text-ink truncate hi-leading">
                    {t('dashboard.recordFeedback')}
                  </span>
                </span>
                <span className="text-xs text-mutedStone shrink-0">
                  {t('nav.feedback')}
                </span>
              </Link>

              <Link
                to="/notifications"
                className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-raised/60 transition-colors duration-150"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-5 flex items-center justify-center shrink-0 text-mutedStone">
                    <Bell className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <span className="text-sm font-medium text-ink truncate hi-leading">
                    {t('dashboard.checkInbox')}
                  </span>
                </span>
                <span
                  className={`font-mono text-xs tabular-num shrink-0 ${
                    unreadNotificationsCount > 0 ? 'text-marigold font-medium' : 'text-mutedStone'
                  }`}
                >
                  {t('dashboard.unreadReminders', { count: unreadNotificationsCount })}
                </span>
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
