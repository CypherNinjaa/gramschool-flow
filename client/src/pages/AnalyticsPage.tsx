import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Download, PhoneCall, WifiOff } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { db } from '../db/database';
import { api } from '../services/api';
import type { AttendanceReport } from '../types/domain';
import {
  computeLocalAttendanceReport,
  normalizeServerAttendanceReport,
} from '../utils/attendanceAnalytics';
import { getBilingualText } from '../utils/bilingual';
import { formatNumber, formatReadableDate, shiftDateDays, toLocalISODate } from '../utils/date';

const RANGE_OPTIONS = [7, 14, 30] as const;

function csvEscape(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function AnalyticsPage() {
  const { t } = useTranslation();
  const { user, classes, language, effectiveOnline } = useApp();

  const [days, setDays] = useState<number>(7);
  const [serverReport, setServerReport] = useState<AttendanceReport | null>(null);

  const allAttendance = useLiveQuery(() => db.attendance.toArray(), [], []) ?? [];
  const allStudents = useLiveQuery(() => db.students.toArray(), [], []) ?? [];

  useEffect(() => {
    if (!effectiveOnline || !user?.schoolId) {
      setServerReport(null);
      return;
    }
    let cancelled = false;
    api
      .fetchAttendanceReport({ schoolId: user.schoolId, days })
      .then((res) => {
        if (!cancelled) setServerReport(res);
      })
      .catch(() => {
        if (!cancelled) setServerReport(null);
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveOnline, user?.schoolId, days]);

  const localReport = useMemo(
    () => computeLocalAttendanceReport(allAttendance, classes, allStudents, days),
    [allAttendance, classes, allStudents, days]
  );

  const report = useMemo(
    () =>
      serverReport
        ? normalizeServerAttendanceReport(serverReport, localReport)
        : localReport,
    [serverReport, localReport]
  );

  const classBreakdown = useMemo(
    () =>
      [...(report.classBreakdown || [])]
        .map((item) => ({
          id: item.classId,
          name: getBilingualText(item.className, language) || item.classId,
          rate: item.attendanceRate,
          presentCount: item.presentCount,
          totalMarked: item.totalMarked,
        }))
        .sort((a, b) => b.rate - a.rate),
    [report.classBreakdown, language]
  );

  const trendChartData = useMemo(() => {
    if (report.dailyTrend && report.dailyTrend.length > 0) {
      return report.dailyTrend;
    }
    return localReport.dailyTrend || [];
  }, [report.dailyTrend, localReport.dailyTrend]);

  const handleExportCsv = () => {
    const today = toLocalISODate();
    const cutoff = shiftDateDays(today, -(days - 1));
    const classMap = new Map(classes.map((c) => [c._id, c]));
    const studentMap = new Map(allStudents.map((s) => [s._id, s]));

    const header = [
      'Date',
      'Class',
      'RollNo',
      'StudentName',
      'Status',
      'GuardianName',
      'GuardianPhone',
      'Note',
    ];
    const rows: string[] = [header.map(csvEscape).join(',')];

    const filtered = allAttendance
      .filter((rec) => rec.date >= cutoff && rec.date <= today)
      .sort((a, b) => b.date.localeCompare(a.date));

    for (const rec of filtered) {
      const cls = classMap.get(rec.classId);
      const clsName = getBilingualText(cls?.name, language) || rec.classId;
      for (const entry of rec.entries || []) {
        const student = studentMap.get(entry.studentId);
        rows.push(
          [
            rec.date,
            clsName,
            student?.rollNo ?? '',
            student?.name ?? entry.studentId,
            entry.status,
            student?.guardianName ?? '',
            student?.guardianPhone ?? '',
            entry.note ?? '',
          ]
            .map(csvEscape)
            .join(',')
        );
      }
    }

    if (rows.length === 1) {
      for (const cb of report.classBreakdown || []) {
        rows.push(
          [
            today,
            getBilingualText(cb.className, language),
            '',
            `Summary (${cb.presentCount}/${cb.totalMarked})`,
            `${cb.attendanceRate}%`,
            '',
            '',
            '',
          ]
            .map(csvEscape)
            .join(',')
        );
      }
    }

    const csvContent = `\uFEFF${rows.join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gramschool-attendance-${days}d-${today}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-ink hi-leading">
            {t('analytics.title')}
          </h1>
          <p className="text-sm text-inkSecondary devanagari-safe">
            {t('analytics.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* Segmented Timeframe Control */}
          <div
            role="group"
            aria-label="Date range"
            className="inline-flex rounded-lg border border-stoneRule bg-raised p-1"
          >
            {RANGE_OPTIONS.map((opt) => {
              const active = days === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setDays(opt)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors duration-150 ${
                    active
                      ? 'bg-paper text-ink shadow-[0_1px_2px_rgba(31,27,22,0.06)]'
                      : 'text-mutedStone hover:text-ink'
                  }`}
                >
                  {t(`analytics.range${opt}`)}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-stoneRule bg-paper px-4 h-10 text-sm font-medium text-ink hover:bg-raised transition-colors duration-150"
          >
            <Download className="w-4 h-4 text-inkSecondary" strokeWidth={1.5} aria-hidden="true" />
            <span>{t('analytics.exportCsv')}</span>
          </button>
        </div>
      </div>

      {!effectiveOnline && (
        <div className="rounded-xl border border-stoneRule bg-marigoldSoft px-4 py-3 text-sm text-ink flex items-center gap-2.5 hi-leading">
          <WifiOff className="w-4 h-4 text-marigold shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span>{t('analytics.offlineNotice')}</span>
        </div>
      )}

      {/* 3 Equal-Height Stat Cards (numbers & labels only) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="register-sheet p-5">
          <div className="text-xs text-mutedStone">{t('analytics.avgRate')}</div>
          <div className="text-3xl font-medium text-ink mt-1.5 tabular-num">
            {formatNumber(report.summary.averageRate, language)}%
          </div>
        </div>

        <div className="register-sheet p-5">
          <div className="text-xs text-mutedStone">{t('analytics.recordsLogged')}</div>
          <div className="text-3xl font-medium text-ink mt-1.5 tabular-num">
            {formatNumber(report.summary.totalRecords, language)}
          </div>
        </div>

        <div className="register-sheet p-5">
          <div className="text-xs text-mutedStone">{t('analytics.chronicCount')}</div>
          <div
            className={`text-3xl font-medium mt-1.5 tabular-num ${
              report.chronicAbsentees.length > 0 ? 'text-terracotta' : 'text-river'
            }`}
          >
            {formatNumber(report.chronicAbsentees.length, language)}
          </div>
        </div>
      </div>

      {/* Asymmetric Data Visualization Moment: Wide Trend Chart (8 cols) + Ranked Class List (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-8 register-sheet p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-medium text-ink hi-leading">
              {t('analytics.trendTitle')}
            </h2>
            <div className="flex items-center gap-4 text-xs text-mutedStone font-mono">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-blackboard inline-block" aria-hidden="true" />
                {t('analytics.presentSeries')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-terracotta inline-block" aria-hidden="true" />
                {t('analytics.absentSeries')}
              </span>
            </div>
          </div>

          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={trendChartData}
                margin={{ top: 10, right: 12, left: -16, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="presentFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#18362B" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#18362B" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#E3DDD2" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#7B7266', fontSize: 12, fontFamily: 'IBM Plex Mono' }}
                  axisLine={{ stroke: '#E3DDD2' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#7B7266', fontSize: 12, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FDFBF7',
                    borderColor: '#E3DDD2',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="present"
                  name={t('analytics.presentSeries')}
                  stroke="#18362B"
                  strokeWidth={2}
                  fill="url(#presentFill)"
                />
                <Area
                  type="monotone"
                  dataKey="absent"
                  name={t('analytics.absentSeries')}
                  stroke="#B91C1C"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  fill="none"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-4 register-sheet p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <h2 className="text-base font-medium text-ink hi-leading border-b border-stoneRule pb-3">
              {t('analytics.chartTitle')}
            </h2>

            <div className="space-y-4">
              {classBreakdown.map((cls) => (
                <div key={cls.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="text-ink truncate hi-leading">{cls.name}</span>
                    <span className="font-mono text-xs font-medium text-ink tabular-num shrink-0">
                      {cls.rate}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-raised overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        cls.rate < 75 ? 'bg-terracotta' : 'bg-blackboard'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, cls.rate))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-stoneRule text-xs text-mutedStone font-mono tabular-num">
            {days}d window
          </div>
        </section>
      </div>

      {/* Chronic Absentees Follow-Up Register */}
      <section className="register-sheet overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stoneRule flex items-center gap-2.5 bg-paper">
          <span className="w-2 h-2 rounded-full bg-terracotta shrink-0" aria-hidden="true" />
          <h2 className="text-base font-medium text-ink hi-leading">
            {t('analytics.chronicTitle')}
          </h2>
        </div>

        {report.chronicAbsentees.length > 0 ? (
          <div className="register-row-divider">
            {report.chronicAbsentees.map((item) => (
              <div
                key={item.studentId}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-paper"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {item.rollNo !== undefined && (
                      <span className="font-mono text-xs text-mutedStone tabular-num">
                        {String(item.rollNo).padStart(2, '0')}
                      </span>
                    )}
                    <span className="font-medium text-base text-ink hi-leading">
                      {item.studentName}
                    </span>
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-terracottaSoft text-terracotta">
                      {t('analytics.consecutiveDays', {
                        count: item.consecutiveAbsences,
                      })}
                    </span>
                  </div>
                  <div className="text-sm text-inkSecondary hi-leading">
                    {getBilingualText(item.className, language)}
                    {item.lastPresentDate
                      ? ` — ${t('analytics.lastPresent', {
                          date: formatReadableDate(item.lastPresentDate, language, false),
                        })}`
                      : ''}
                  </div>
                  {(item.guardianName || item.guardianPhone) && (
                    <div className="text-xs text-mutedStone hi-leading">
                      {t('analytics.guardianContact')}: {item.guardianName || ''}{' '}
                      {item.guardianPhone ? (
                        <span className="font-mono tabular-num">({item.guardianPhone})</span>
                      ) : (
                        ''
                      )}
                    </div>
                  )}
                </div>

                {item.guardianPhone && (
                  <a
                    href={`tel:${item.guardianPhone}`}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-stoneRule bg-chalk px-4 h-11 font-mono text-xs font-medium text-ink hover:bg-raised transition-colors duration-150 shrink-0"
                  >
                    <PhoneCall className="w-4 h-4 text-terracotta" strokeWidth={1.5} aria-hidden="true" />
                    <span className="tabular-num">{item.guardianPhone}</span>
                  </a>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-5 flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-river shrink-0 mt-1" strokeWidth={1.5} aria-hidden="true" />
            <div>
              <h3 className="font-medium text-ink text-sm hi-leading">
                {t('analytics.chronicEmptyTitle')}
              </h3>
              <p className="text-xs sm:text-sm text-inkSecondary hi-leading mt-0.5">
                {t('analytics.chronicEmptyBody')}
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
