import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  Save,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, ApiError, downloadAuthenticatedCsv } from '@/lib/api';
import { exportClassAttendancePdf, exportCompliancePdf } from '@/lib/exportUtils';
import { formatLocalDate, cn } from '@/lib/utils';
import type {
  AttendanceEntry,
  AttendanceRecord,
  AttendanceStatus,
  ClassRoom,
  ComplianceResponse,
  StudentRecord,
} from '@/types/domain';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/Popover';
import { PaginationBar, usePagination } from '@/components/ui/PaginationBar';
import { StudentProfileSheet } from '@/components/students/StudentProfileSheet';

export const AttendancePage: React.FC = () => {
  const { user, activeSchool } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const isAdmin = user?.role === 'admin';
  const assignedClass = user?.assignedClass || null;

  const [date, setDate] = useState<string>(() => searchParams.get('date') || formatLocalDate(new Date()));
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>(
    () => searchParams.get('classId') || assignedClass?._id || ''
  );

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [record, setRecord] = useState<AttendanceRecord | null>(null);
  const [entriesMap, setEntriesMap] = useState<Map<string, AttendanceEntry>>(new Map());
  const [compliance, setCompliance] = useState<ComplianceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profileStudentId, setProfileStudentId] = useState<string | null>(null);

  const loadAdminCompliance = useCallback(async () => {
    if (!isAdmin || !activeSchool) return;
    try {
      const [clsRes, compRes] = await Promise.all([
        apiRequest<{ classes: ClassRoom[] }>(`/api/classes?schoolId=${activeSchool._id}`),
        apiRequest<ComplianceResponse>(
          `/api/attendance/compliance?schoolId=${activeSchool._id}&date=${date}`
        ),
      ]);
      setClasses(clsRes.classes);
      setCompliance(compRes);
      if (!selectedClassId && clsRes.classes[0]) {
        setSelectedClassId(clsRes.classes[0]._id);
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load compliance');
    }
  }, [isAdmin, activeSchool, date, selectedClassId]);

  const loadRegister = useCallback(async () => {
    const targetClassId = isAdmin ? selectedClassId : assignedClass?._id;
    if (!targetClassId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{
        classRoom: ClassRoom;
        date: string;
        students: StudentRecord[];
        record: AttendanceRecord | null;
      }>(`/api/attendance?classId=${targetClassId}&date=${date}`);

      setStudents(res.students);
      setRecord(res.record);

      const nextMap = new Map<string, AttendanceEntry>();
      for (const st of res.students) {
        const saved = res.record?.entries.find((e) => e.studentId === st._id);
        nextMap.set(st._id, {
          studentId: st._id,
          status: saved?.status || 'present',
          note: saved?.note || '',
        });
      }
      setEntriesMap(nextMap);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to load attendance register');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, selectedClassId, assignedClass?._id, date]);

  useEffect(() => {
    if (isAdmin) {
      loadAdminCompliance();
    }
  }, [isAdmin, loadAdminCompliance]);

  useEffect(() => {
    loadRegister();
  }, [loadRegister]);

  const setStudentStatus = (studentId: string, status: AttendanceStatus) => {
    setEntriesMap((prev) => {
      const next = new Map(prev);
      const current = next.get(studentId) || { studentId, status: 'present', note: '' };
      next.set(studentId, { ...current, status });
      return next;
    });
  };

  const setStudentNote = (studentId: string, note: string) => {
    setEntriesMap((prev) => {
      const next = new Map(prev);
      const current = next.get(studentId) || { studentId, status: 'present', note: '' };
      next.set(studentId, { ...current, note });
      return next;
    });
  };

  const markAllPresent = () => {
    setEntriesMap((prev) => {
      const next = new Map(prev);
      for (const st of students) {
        const cur = next.get(st._id) || { studentId: st._id, status: 'present', note: '' };
        next.set(st._id, { ...cur, status: 'present' });
      }
      return next;
    });
    toast.success('All students marked present (click Save to submit)');
  };

  const handleSaveAttendance = async () => {
    const targetClassId = isAdmin ? selectedClassId : assignedClass?._id;
    if (!targetClassId) return;
    setSaving(true);
    try {
      const entries = students.map((st) => {
        const entry = entriesMap.get(st._id);
        return {
          studentId: st._id,
          status: entry?.status || 'present',
          note: entry?.note || '',
        };
      });
      const res = await apiRequest<{ record: AttendanceRecord }>('/api/attendance', {
        method: 'POST',
        body: JSON.stringify({ classId: targetClassId, date, entries }),
      });
      setRecord(res.record);
      toast.success(`Attendance saved for ${date}`);
      if (isAdmin) {
        await loadAdminCompliance();
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to save attendance');
    } finally {
      setSaving(false);
    }
  };

  const summaryCounts = useMemo(() => {
    if (isAdmin && !record) {
      return { total: students.length, present: 0, absent: 0, late: 0, unmarked: students.length };
    }
    let present = 0;
    let absent = 0;
    let late = 0;
    for (const st of students) {
      const status = entriesMap.get(st._id)?.status || 'present';
      if (status === 'present') present++;
      else if (status === 'absent') absent++;
      else if (status === 'late') late++;
    }
    return { total: students.length, present, absent, late, unmarked: 0 };
  }, [students, entriesMap, record, isAdmin]);

  const handleExportCsv = async (scope: 'class' | 'school') => {
    if (!activeSchool) return;
    try {
      const params = new URLSearchParams({
        schoolId: activeSchool._id,
        from: date,
        to: date,
      });
      const targetClassId = isAdmin ? selectedClassId : assignedClass?._id;
      if (scope === 'class' && targetClassId) {
        params.set('classId', targetClassId);
      }
      await downloadAuthenticatedCsv(
        `/api/attendance/export?${params.toString()}`,
        `attendance-${scope}-${date}.csv`
      );
      toast.success('Attendance CSV exported');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Export failed');
    }
  };

  const handleExportClassPdf = () => {
    if (!activeSchool) return;
    const clsObj = isAdmin
      ? classes.find((c) => c._id === selectedClassId)
      : assignedClass;
    const classLabel = clsObj ? `${clsObj.name}-${clsObj.section}` : 'Class';
    const takenByName =
      typeof record?.takenByTeacherId === 'object' && record.takenByTeacherId
        ? record.takenByTeacherId.fullName
        : user?.fullName || 'Not submitted yet';

    exportClassAttendancePdf({
      schoolName: activeSchool.name,
      className: classLabel,
      date,
      takenBy: takenByName,
      students,
      entries: isAdmin && !record ? new Map() : entriesMap,
    });
    toast.success('Class attendance PDF exported');
  };

  const {
    pageItems: pagedStudents,
    currentPage,
    pageSize,
    totalItems,
    setCurrentPage,
    setPageSize,
  } = usePagination(students, 10);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedClassId, date, setCurrentPage]);

  // Strict RBAC guard UI for Subject-only teachers
  if (!isAdmin && !assignedClass) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-line bg-surface p-8 text-center mt-8">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-warn-soft text-warn">
          <Lock className="h-5 w-5" />
        </div>
        <h1 className="mt-4 font-display text-xl font-semibold text-ink">
          Class Teacher Access Required
        </h1>
        <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
          Only a class's designated Class Teacher can mark and submit daily attendance. Your account is currently configured for subject teaching only.
        </p>
        <div className="mt-6 flex justify-center">
          <Button onClick={() => navigate('/my-schedule')}>View my teaching schedule</Button>
        </div>
      </div>
    );
  }

  const complianceByClassId = useMemo(
    () => new Map((compliance?.classes || []).map((row) => [row.classId, row])),
    [compliance]
  );

  const activeClassLabel = isAdmin
    ? (() => {
        const c = classes.find((item) => item._id === selectedClassId);
        return c ? `${c.name}-${c.section}` : 'Select class';
      })()
    : `${assignedClass?.name}-${assignedClass?.section}`;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold text-ink">
            {isAdmin ? 'Attendance Command Center' : `Class Attendance · ${activeClassLabel}`}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {isAdmin
              ? 'Monitor Class Teacher submissions and inspect or export class registers.'
              : 'Mark daily student attendance for your assigned class and export registers.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            type="date"
            aria-label="Attendance date"
            value={date}
            onChange={(e) => {
              if (e.target.value) {
                setDate(e.target.value);
                setSearchParams((prev) => {
                  const p = new URLSearchParams(prev);
                  p.set('date', e.target.value);
                  return p;
                });
              }
            }}
            className="h-9 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink tabular focus:border-cobalt focus:outline-none"
          />

          {isAdmin && classes.length > 0 && (
            <Select
              value={selectedClassId}
              onValueChange={(val) => {
                setSelectedClassId(val);
                setSearchParams((prev) => {
                  const p = new URLSearchParams(prev);
                  p.set('classId', val);
                  return p;
                });
              }}
            >
              <SelectTrigger aria-label="Select class" className="w-[220px] sm:w-[250px] h-9 text-xs font-semibold">
                <SelectValue placeholder="Choose class" />
              </SelectTrigger>
              <SelectContent>
                {classes.map((cls) => {
                  const comp = complianceByClassId.get(cls._id);
                  const statusLabel = comp
                    ? comp.status === 'submitted'
                      ? ` · Taken (${comp.presentCount}/${comp.totalStudents})`
                      : ' · Pending'
                    : '';
                  return (
                    <SelectItem key={cls._id} value={cls._id}>
                      {`${cls.name}-${cls.section}${statusLabel}`}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="sm">
                <Download className="h-3.5 w-3.5" />
                Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={handleExportClassPdf}>
                <FileText className="h-4 w-4 text-cobalt" />
                Class Register PDF
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => handleExportCsv('class')}>
                <FileSpreadsheet className="h-4 w-4 text-ok" />
                Class Register CSV
              </DropdownMenuItem>
              {isAdmin && compliance && (
                <>
                  <DropdownMenuItem
                    onSelect={() =>
                      exportCompliancePdf({
                        schoolName: activeSchool?.name || 'School',
                        date,
                        rows: compliance.classes,
                      })
                    }
                  >
                    <FileText className="h-4 w-4 text-ink-secondary" />
                    All Classes Compliance PDF
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => handleExportCsv('school')}>
                    <FileSpreadsheet className="h-4 w-4 text-ink-secondary" />
                    All Classes Attendance CSV
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Summary & Action Strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-line bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant={record ? 'ok' : 'warn'}>
            {record
              ? `Submitted by ${
                  typeof record.takenByTeacherId === 'object'
                    ? record.takenByTeacherId.fullName
                    : 'Teacher'
                }`
              : 'Not submitted yet for this date'}
          </Badge>
          {isAdmin && compliance && (
            <Badge variant="neutral" className="tabular">
              School: {compliance.summary.submittedCount}/{compliance.summary.totalClasses} classes taken
            </Badge>
          )}
          <span className="text-xs text-ink-secondary tabular">
            {isAdmin && !record
              ? `${activeClassLabel}: 0 Present · 0 Absent · 0 Late (${summaryCounts.unmarked} unmarked)`
              : !isAdmin && !record
              ? `Draft (${activeClassLabel}): ${summaryCounts.present} Present · ${summaryCounts.absent} Absent · ${summaryCounts.late} Late`
              : `${activeClassLabel}: ${summaryCounts.present} Present · ${summaryCounts.absent} Absent · ${summaryCounts.late} Late`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!isAdmin ? (
            <>
              <Button type="button" variant="secondary" size="sm" onClick={markAllPresent}>
                Mark all present
              </Button>
              <Button type="button" size="sm" onClick={handleSaveAttendance} disabled={saving || students.length === 0}>
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : record ? 'Update attendance' : 'Save attendance'}
              </Button>
            </>
          ) : (
            <span className="text-xs text-ink-muted">
              Read-only Admin audit — only the assigned Class Teacher marks attendance
            </span>
          )}
        </div>
      </div>

      {/* Register Table */}
      <div className="rounded-xl border border-line bg-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-ground text-xs font-medium text-ink-secondary">
                <th className="px-4 py-3 w-20">Roll #</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-sm text-ink-muted">
                    Loading register...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-sm text-ink-muted">
                    No students enrolled in this class yet.
                  </td>
                </tr>
              ) : (
                pagedStudents.map((st) => {
                  const entry = entriesMap.get(st._id) || {
                    studentId: st._id,
                    status: 'present' as AttendanceStatus,
                    note: '',
                  };
                  return (
                    <tr key={st._id} className="hover:bg-ground/50 transition-colors">
                      <td className="px-4 py-3 text-xs font-semibold text-ink-secondary tabular">
                        {st.rollNumber}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setProfileStudentId(st._id)}
                          className="font-medium text-ink hover:text-cobalt hover:underline text-left"
                        >
                          {st.fullName}
                        </button>
                        {st.guardianPhone && (
                          <p className="text-[11px] text-ink-muted tabular">{st.guardianPhone}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {!isAdmin ? (
                          <div className="inline-flex rounded-lg border border-line bg-ground p-0.5">
                            {(
                              [
                                { val: 'present', label: 'Present', cls: 'bg-ok text-white' },
                                { val: 'absent', label: 'Absent', cls: 'bg-err text-white' },
                                { val: 'late', label: 'Late', cls: 'bg-warn text-white' },
                              ] as const
                            ).map((opt) => {
                              const active = entry.status === opt.val;
                              return (
                                <button
                                  key={opt.val}
                                  type="button"
                                  onClick={() => setStudentStatus(st._id, opt.val)}
                                  className={cn(
                                    'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                                    active
                                      ? opt.cls
                                      : 'text-ink-secondary hover:text-ink'
                                  )}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        ) : record ? (
                          <Badge
                            variant={
                              entry.status === 'present'
                                ? 'ok'
                                : entry.status === 'absent'
                                ? 'err'
                                : 'warn'
                            }
                            className="capitalize"
                          >
                            {entry.status}
                          </Badge>
                        ) : (
                          <span className="text-xs text-ink-muted">Pending</span>
                        )}
                      </td>
                      <td className="px-4 py-3 min-w-[200px]">
                        {!isAdmin ? (
                          <Input
                            value={entry.note}
                            onChange={(e) => setStudentNote(st._id, e.target.value)}
                            placeholder="Optional remark..."
                            className="h-8 text-xs"
                          />
                        ) : (
                          <span className="text-xs text-ink-secondary">{entry.note || '—'}</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {!loading && totalItems > 0 && (
          <PaginationBar
            totalItems={totalItems}
            currentPage={currentPage}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            itemLabel="students"
          />
        )}
      </div>

      <StudentProfileSheet
        studentId={profileStudentId}
        onClose={() => setProfileStudentId(null)}
      />
    </div>
  );
};
