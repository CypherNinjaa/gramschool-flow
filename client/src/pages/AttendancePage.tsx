import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCheck,
  MessageSquare,
  Save,
  UserCheck,
  X,
} from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';
import { db, upsertAttendanceLocal } from '../db/database';
import { api } from '../services/api';
import {
  computeAttendanceSummary,
  enqueueAttendanceMutation,
} from '../services/syncManager';
import type {
  AttendanceEntry,
  AttendanceRecord,
  AttendanceStatus,
  Student,
} from '../types/domain';
import { getBilingualText } from '../utils/bilingual';
import { formatNumber, toLocalISODate } from '../utils/date';

const STATUS_OPTIONS: Array<{
  value: AttendanceStatus;
  labelKey: string;
  activeClass: string;
}> = [
  {
    value: 'present',
    labelKey: 'attendance.statusPresent',
    activeClass: 'bg-riverSoft text-river border-river/50',
  },
  {
    value: 'absent',
    labelKey: 'attendance.statusAbsent',
    activeClass: 'bg-terracottaSoft text-terracotta border-terracotta/50',
  },
  {
    value: 'late',
    labelKey: 'attendance.statusLate',
    activeClass: 'bg-marigoldSoft text-marigold border-marigold/50',
  },
  {
    value: 'half_day',
    labelKey: 'attendance.statusHalfDay',
    activeClass: 'bg-blackboard text-white border-blackboard',
  },
];

export function AttendancePage() {
  const { t } = useTranslation();
  const {
    classes,
    selectedClassId,
    setSelectedClassId,
    language,
    effectiveOnline,
    user,
  } = useApp();

  const [date, setDate] = useState<string>(() => toLocalISODate());
  const [statusMap, setStatusMap] = useState<Record<string, AttendanceStatus>>({});
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [openNoteId, setOpenNoteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<{
    type: 'offline' | 'synced';
    text: string;
  } | null>(null);

  const activeClassId = selectedClassId || classes[0]?._id || '';

  const students =
    useLiveQuery(
      (): Promise<Student[]> =>
        activeClassId
          ? db.students.where('classId').equals(activeClassId).sortBy('rollNo')
          : Promise.resolve([] as Student[]),
      [activeClassId],
      [] as Student[]
    ) ?? [];

  const cachedRecord = useLiveQuery(
    (): Promise<AttendanceRecord | undefined> =>
      activeClassId
        ? db.attendance
            .where('[classId+date]')
            .equals([activeClassId, date])
            .first()
        : Promise.resolve(undefined),
    [activeClassId, date],
    undefined as AttendanceRecord | undefined
  );

  const pendingForClassDate =
    useLiveQuery(
      () =>
        db.outbox
          .where('entity')
          .equals('attendance')
          .filter(
            (item) =>
              item.payload.classId === activeClassId && item.payload.date === date
          )
          .count(),
      [activeClassId, date],
      0
    ) ?? 0;

  useEffect(() => {
    if (!effectiveOnline || !activeClassId || pendingForClassDate > 0) return;
    let cancelled = false;
    api
      .fetchAttendance({ classId: activeClassId, date })
      .then(async (res) => {
        if (cancelled) return;
        const rec = res.record;
        if (rec) {
          await upsertAttendanceLocal(rec);
        }
      })
      .catch(() => {
        // Offline cache remains intact
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveOnline, activeClassId, date, pendingForClassDate]);

  useEffect(() => {
    setSaveNotice(null);
    setOpenNoteId(null);
  }, [activeClassId, date]);

  useEffect(() => {
    const nextStatus: Record<string, AttendanceStatus> = {};
    const nextNotes: Record<string, string> = {};

    for (const student of students) {
      nextStatus[student._id] = 'present';
    }

    if (cachedRecord?.entries) {
      for (const entry of cachedRecord.entries) {
        nextStatus[entry.studentId] = entry.status;
        if (entry.note) nextNotes[entry.studentId] = entry.note;
      }
    }

    setStatusMap(nextStatus);
    setNoteMap(nextNotes);
  }, [activeClassId, date, cachedRecord, students]);

  const entries: AttendanceEntry[] = useMemo(
    () =>
      students.map((student) => ({
        studentId: student._id,
        status: statusMap[student._id] || 'present',
        note: noteMap[student._id]?.trim() || undefined,
      })),
    [students, statusMap, noteMap]
  );

  const summary = useMemo(() => computeAttendanceSummary(entries), [entries]);

  const handleSetStatus = (studentId: string, status: AttendanceStatus) => {
    setStatusMap((prev) => ({ ...prev, [studentId]: status }));
    setSaveNotice(null);
  };

  const handleMarkAllPresent = () => {
    const all: Record<string, AttendanceStatus> = {};
    for (const student of students) {
      all[student._id] = 'present';
    }
    setStatusMap(all);
    setSaveNotice(null);
  };

  const handleSave = async () => {
    if (!activeClassId || students.length === 0) return;
    setSaving(true);
    setSaveNotice(null);
    try {
      const result = await enqueueAttendanceMutation({
        classId: activeClassId,
        date,
        entries,
        schoolId: user?.schoolId,
      });

      if (result.synced) {
        setSaveNotice({
          type: 'synced',
          text: t('attendance.savedSyncedMsg'),
        });
      } else {
        setSaveNotice({
          type: 'offline',
          text: t('attendance.savedOfflineMsg'),
        });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-ink hi-leading">
          {t('attendance.title')}
        </h1>
        <p className="text-sm text-inkSecondary devanagari-safe">
          {t('attendance.subtitle')}
        </p>
      </div>

      {/* Controls Bar */}
      <div className="register-sheet p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
        <div>
          <label
            htmlFor="att-class-select"
            className="block text-xs font-medium text-inkSecondary mb-1.5"
          >
            {t('attendance.classLabel')}
          </label>
          <select
            id="att-class-select"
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
            htmlFor="att-date-input"
            className="block text-xs font-medium text-inkSecondary mb-1.5"
          >
            {t('attendance.dateLabel')}
          </label>
          <input
            id="att-date-input"
            type="date"
            value={date}
            max={toLocalISODate()}
            onChange={(e) => setDate(e.target.value)}
            className="w-full h-12 rounded-lg border border-stoneRule bg-chalk/60 px-3 font-mono text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={handleMarkAllPresent}
          disabled={students.length === 0}
          className="w-full h-12 rounded-lg border border-stoneRule bg-raised px-4 text-sm font-medium text-ink hover:bg-stoneRule/50 transition-colors duration-150 inline-flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <CheckCheck className="w-4 h-4 text-inkSecondary" strokeWidth={1.5} aria-hidden="true" />
          <span>{t('attendance.markAllPresent')}</span>
        </button>
      </div>

      {/* Quiet Warm-Paper Summary Bar */}
      <div className="register-sheet ledger-accent p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="grid grid-cols-4 gap-4 sm:gap-8 flex-1 min-w-[240px]">
          <div>
            <div className="text-xs text-mutedStone">{t('attendance.summaryPresent')}</div>
            <div className="text-xl font-medium text-river tabular-num mt-0.5">
              {formatNumber(summary.present, language)}
            </div>
          </div>
          <div>
            <div className="text-xs text-mutedStone">{t('attendance.summaryAbsent')}</div>
            <div className="text-xl font-medium text-terracotta tabular-num mt-0.5">
              {formatNumber(summary.absent, language)}
            </div>
          </div>
          <div>
            <div className="text-xs text-mutedStone">{t('attendance.summaryLate')}</div>
            <div className="text-xl font-medium text-marigold tabular-num mt-0.5">
              {formatNumber(summary.late, language)}
            </div>
          </div>
          <div>
            <div className="text-xs text-mutedStone">{t('attendance.summaryTotal')}</div>
            <div className="text-xl font-medium text-ink tabular-num mt-0.5">
              {formatNumber(summary.total, language)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {pendingForClassDate > 0 && (
            <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-marigoldSoft text-marigold">
              {t('attendance.queuedTag')}
            </span>
          )}
          {students.length > 0 && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className={`h-12 px-5 rounded-lg font-medium text-sm text-white inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-colors duration-150 disabled:opacity-60 ${
                effectiveOnline
                  ? 'bg-blackboard hover:bg-blackboardSoft'
                  : 'bg-marigold hover:bg-amber-800'
              }`}
            >
              <Save className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>
                {saving
                  ? t('attendance.saving')
                  : effectiveOnline
                  ? t('attendance.saveAndSync')
                  : t('attendance.saveOffline')}
              </span>
            </button>
          )}
        </div>
      </div>

      {saveNotice && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm flex items-center gap-2.5 hi-leading ${
            saveNotice.type === 'synced'
              ? 'bg-riverSoft border-river/25 text-blackboard'
              : 'bg-marigoldSoft border-marigold/30 text-ink'
          }`}
        >
          <UserCheck className="w-4 h-4 shrink-0 text-blackboard" strokeWidth={1.5} aria-hidden="true" />
          <span>{saveNotice.text}</span>
        </div>
      )}

      {/* Ruled Classroom Register Ledger */}
      {students.length > 0 ? (
        <div className="register-sheet overflow-hidden">
          <div className="register-row-divider">
            {students.map((student) => {
              const currentStatus = statusMap[student._id] || 'present';
              const noteValue = noteMap[student._id] || '';
              const isNoteOpen = openNoteId === student._id || noteValue.length > 0;

              return (
                <div key={student._id} className="p-4 sm:p-5 space-y-3 bg-paper">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-chalk border border-stoneRule font-mono text-xs font-medium text-mutedStone tabular-num shrink-0">
                        {String(student.rollNo).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <div className="text-base font-medium text-ink hi-leading">
                          {student.name}
                        </div>
                        <div className="text-xs text-inkSecondary hi-leading">
                          {t('attendance.guardianLabel')}: {student.guardianName} (
                          <span className="font-mono tabular-num">{student.guardianPhone}</span>)
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setOpenNoteId((prev) =>
                          prev === student._id ? null : student._id
                        )
                      }
                      aria-expanded={isNoteOpen}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-stoneRule bg-chalk px-3 h-10 text-xs font-medium text-inkSecondary hover:text-ink hover:bg-raised transition-colors duration-150 shrink-0"
                    >
                      <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                      <span>{t('attendance.noteToggle')}</span>
                    </button>
                  </div>

                  {/* Tactile 48px Attendance Status Controls */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {STATUS_OPTIONS.map((opt) => {
                      const active = currentStatus === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleSetStatus(student._id, opt.value)}
                          className={`min-h-[48px] rounded-lg border px-3 text-sm font-medium active:scale-[0.98] transition-colors duration-150 flex items-center justify-center gap-1.5 ${
                            active
                              ? opt.activeClass
                              : 'bg-chalk text-ink border-stoneRule hover:bg-raised'
                          }`}
                        >
                          {active && opt.value === 'present' && (
                            <Check className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                          )}
                          {active && opt.value === 'absent' && (
                            <X className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                          )}
                          <span className="hi-leading">{t(opt.labelKey)}</span>
                        </button>
                      );
                    })}
                  </div>

                  {isNoteOpen && (
                    <div>
                      <input
                        type="text"
                        value={noteValue}
                        onChange={(e) =>
                          setNoteMap((prev) => ({
                            ...prev,
                            [student._id]: e.target.value,
                          }))
                        }
                        placeholder={t('attendance.notePlaceholder')}
                        className="w-full h-11 rounded-lg border border-stoneRule bg-chalk/60 px-3 text-sm text-ink focus:border-blackboard focus:bg-paper focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="register-sheet p-6 space-y-1.5">
          <h2 className="font-medium text-base text-ink hi-leading">
            {t('attendance.noStudentsTitle')}
          </h2>
          <p className="text-sm text-inkSecondary hi-leading">
            {t('attendance.noStudentsBody')}
          </p>
        </div>
      )}

      {/* Non-sticky Bottom Save Action */}
      {students.length > 0 && (
        <div className="pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className={`w-full h-12 rounded-lg font-medium text-sm text-white flex items-center justify-center gap-2 active:scale-[0.99] transition-colors duration-150 disabled:opacity-60 ${
              effectiveOnline
                ? 'bg-blackboard hover:bg-blackboardSoft'
                : 'bg-marigold hover:bg-amber-800'
            }`}
          >
            <Save className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            <span>
              {saving
                ? t('attendance.saving')
                : effectiveOnline
                ? t('attendance.saveAndSync')
                : t('attendance.saveOffline')}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
