import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarRange,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, ApiError, downloadAuthenticatedCsv } from '@/lib/api';
import { exportCompliancePdf } from '@/lib/exportUtils';
import { formatLocalDate, cn } from '@/lib/utils';
import type { AttendanceSummaryResponse, ComplianceResponse } from '@/types/domain';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/Popover';
import { PaginationBar, usePagination } from '@/components/ui/PaginationBar';

export const OverviewPage: React.FC = () => {
  const { activeSchool } = useAuth();
  const navigate = useNavigate();

  const [date, setDate] = useState<string>(() => formatLocalDate(new Date()));
  const [compliance, setCompliance] = useState<ComplianceResponse | null>(null);
  const [summary, setSummary] = useState<AttendanceSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    if (!activeSchool) return;
    setLoading(true);
    try {
      const to = date;
      const fromDate = new Date(`${date}T00:00:00`);
      fromDate.setDate(fromDate.getDate() - 6);
      const from = formatLocalDate(fromDate);

      const [compRes, sumRes] = await Promise.all([
        apiRequest<ComplianceResponse>(
          `/api/attendance/compliance?schoolId=${activeSchool._id}&date=${date}`
        ),
        apiRequest<AttendanceSummaryResponse>(
          `/api/attendance/summary?schoolId=${activeSchool._id}&from=${from}&to=${to}`
        ),
      ]);
      setCompliance(compRes);
      setSummary(sumRes);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load overview');
    } finally {
      setLoading(false);
    }
  }, [activeSchool, date]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleExportCsv = async () => {
    if (!activeSchool) return;
    try {
      await downloadAuthenticatedCsv(
        `/api/attendance/export?schoolId=${activeSchool._id}&from=${date}&to=${date}`,
        `attendance-${date}.csv`
      );
      toast.success('Attendance CSV exported');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Export failed');
    }
  };

  const handleExportPdf = () => {
    if (!activeSchool || !compliance) return;
    exportCompliancePdf({
      schoolName: activeSchool.name,
      date,
      rows: compliance.classes,
    });
    toast.success('Compliance PDF exported');
  };

  const metrics = compliance?.summary;
  const complianceClasses = compliance?.classes || [];
  const compliancePager = usePagination(complianceClasses, 10);

  useEffect(() => {
    compliancePager.setCurrentPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, activeSchool?._id]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold text-ink">
            {activeSchool?.name || 'School Overview'}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Real-time attendance compliance across classes and schedule controls.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            type="date"
            aria-label="Compliance date"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="h-9 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink tabular focus:border-cobalt focus:outline-none"
          />

          <Button variant="secondary" size="sm" onClick={() => navigate('/schedule')}>
            <CalendarRange className="h-3.5 w-3.5 text-cobalt" />
            Schedule Canvas
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm">
                <Download className="h-3.5 w-3.5" />
                Export attendance
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={handleExportPdf}>
                <FileText className="h-4 w-4 text-cobalt" />
                Download Compliance PDF
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={handleExportCsv}>
                <FileSpreadsheet className="h-4 w-4 text-ok" />
                Download Daily Register CSV
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* School Pulse Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-muted">Classes submitted</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-ink tabular">
            {metrics ? `${metrics.submittedCount} / ${metrics.totalClasses}` : '—'}
          </p>
          <p className="mt-1 text-xs text-ok">
            {metrics ? `${metrics.pendingCount} pending roll call` : 'Loading'}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-muted">Attendance rate</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-ink tabular">
            {metrics ? `${metrics.attendanceRate}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-ink-secondary tabular">
            {metrics ? `${metrics.presentToday} present today` : '—'}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-muted">Absent / Late today</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-err tabular">
            {metrics ? metrics.absentToday + metrics.lateToday : '—'}
          </p>
          <p className="mt-1 text-xs text-ink-secondary tabular">
            {metrics ? `${metrics.absentToday} absent · ${metrics.lateToday} late` : '—'}
          </p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-muted">Faculty & students</p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-ink tabular">
            {activeSchool?.studentCount ?? metrics?.totalStudents ?? '—'}
          </p>
          <p className="mt-1 text-xs text-ink-secondary tabular">
            {activeSchool?.teacherCount ?? 0} active teachers
          </p>
        </div>
      </div>

      {/* Two-Column Operational Split: Compliance Radar + 7-Day Attendance Bar Chart */}
      <div className="grid xl:grid-cols-12 gap-5 items-start">
        {/* Left: Teacher Attendance Compliance Board */}
        <div className="xl:col-span-7 rounded-xl border border-line bg-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div>
              <h2 className="font-display text-base font-semibold text-ink">
                Class Teacher Attendance Compliance
              </h2>
              <p className="text-xs text-ink-muted">
                Track which Class Teacher has taken attendance vs. who is pending for {date}.
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/teachers')}
              className="hidden sm:inline-flex"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Manage teachers
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-ground text-xs font-medium text-ink-secondary">
                  <th className="px-4 py-2.5">Class</th>
                  <th className="px-4 py-2.5">Class Teacher</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Marked</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-ink-muted">
                      Checking compliance...
                    </td>
                  </tr>
                ) : !compliance || compliance.classes.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-ink-muted">
                      No classes configured for this school yet.
                    </td>
                  </tr>
                ) : (
                  compliancePager.pageItems.map((row) => (
                    <tr key={row.classId} className="hover:bg-ground/60 transition-colors">
                      <td className="px-4 py-3 font-medium text-ink">
                        {row.className}-{row.section}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-secondary">
                        {row.classTeacher ? (
                          <div>
                            <p className="font-medium text-ink">{row.classTeacher.fullName}</p>
                            <p className="text-[11px] text-ink-muted">{row.classTeacher.employeeCode}</p>
                          </div>
                        ) : (
                          <span className="text-warn font-medium">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {row.status === 'submitted' ? (
                          <Badge variant="ok">
                            <CheckCircle2 className="h-3 w-3" />
                            Taken
                          </Badge>
                        ) : row.status === 'pending' ? (
                          <Badge variant="warn">
                            <Clock className="h-3 w-3" />
                            Not taken
                          </Badge>
                        ) : (
                          <Badge variant="neutral">No Class Teacher</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs tabular text-ink">
                        {row.status === 'submitted'
                          ? `${row.presentCount}/${row.totalStudents} (${row.attendanceRate}%)`
                          : `0/${row.totalStudents}`}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/attendance?classId=${row.classId}&date=${date}`)}
                        >
                          {row.status === 'submitted' ? 'View roll' : 'Open register'}
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {!loading && compliancePager.totalItems > 0 && (
            <PaginationBar
              totalItems={compliancePager.totalItems}
              currentPage={compliancePager.currentPage}
              pageSize={compliancePager.pageSize}
              onPageChange={compliancePager.setCurrentPage}
              onPageSizeChange={compliancePager.setPageSize}
              itemLabel="classes"
            />
          )}
        </div>

        {/* Right: 7-Day Attendance Trend Chart */}
        <div className="xl:col-span-5 rounded-xl border border-line bg-surface p-4">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-ink">7-Day Attendance Rate</h2>
            <p className="text-xs text-ink-muted">
              Percentage of marked students present across all classes.
            </p>
          </div>
          <div className="h-64 w-full">
            {summary && summary.daily.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.daily} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(val: string) => val.slice(5)}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    unit="%"
                  />
                  <Tooltip
                    formatter={(value: number) => [`${value}%`, 'Attendance']}
                    contentStyle={{
                      borderRadius: '10px',
                      borderColor: '#E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="rate" fill="#1D4ED8" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-line text-xs text-ink-muted">
                Submit daily attendance registers to visualize trends.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
