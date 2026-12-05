import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Eye,
  GraduationCap,
  KeyRound,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';
import type {
  ClassRoom,
  PromoteStudentsResponse,
  RolloverAcademicYearResponse,
  StudentRecord,
} from '@/types/domain';
import { Button } from '@/components/ui/Button';
import { Input, Label, PasswordInput } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/Popover';
import { PaginationBar, usePagination } from '@/components/ui/PaginationBar';
import { StudentProfileSheet } from '@/components/students/StudentProfileSheet';

function parseGradeLevel(name: string): number | null {
  const match = String(name || '').match(/(\d+)/);
  return match ? parseInt(match[1], 10) : null;
}

function suggestNextTarget(source: ClassRoom, allClasses: ClassRoom[]): string {
  const level = parseGradeLevel(source.name);
  if (level !== null) {
    const exactSection = allClasses.find(
      (c) =>
        c._id !== source._id &&
        parseGradeLevel(c.name) === level + 1 &&
        c.section.toLowerCase() === source.section.toLowerCase()
    );
    if (exactSection) return exactSection._id;

    const anySection = allClasses.find(
      (c) => c._id !== source._id && parseGradeLevel(c.name) === level + 1
    );
    if (anySection) return anySection._id;
  }
  return 'graduate';
}

function sortClassesDescending(allClasses: ClassRoom[]): ClassRoom[] {
  return [...allClasses].sort((a, b) => {
    const la = parseGradeLevel(a.name);
    const lb = parseGradeLevel(b.name);
    if (la !== null && lb !== null && la !== lb) return lb - la;
    if (la !== null && lb === null) return -1;
    if (la === null && lb !== null) return 1;
    return b.name.localeCompare(a.name) || a.section.localeCompare(b.section);
  });
}

function computeNextSessionLabel(currentSession = ''): string {
  const trimmed = String(currentSession || '').trim();
  const rangeMatch = trimmed.match(/^(\d{4})-(\d{2}|\d{4})$/);
  if (rangeMatch) {
    const startYear = Number(rangeMatch[1]) + 1;
    const rawSuffix = rangeMatch[2];
    if (rawSuffix.length === 2) {
      const nextSuffix = String((Number(rawSuffix) + 1) % 100).padStart(2, '0');
      return `${startYear}-${nextSuffix}`;
    }
    return `${startYear}-${Number(rawSuffix) + 1}`;
  }
  const singleYear = trimmed.match(/^(\d{4})$/);
  if (singleYear) return String(Number(singleYear[1]) + 1);
  return trimmed;
}

export const StudentsPage: React.FC = () => {
  const { activeSchool, refreshSchools } = useAuth();
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [statusTab, setStatusTab] = useState<'active' | 'graduated'>('active');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Batch checkbox selection
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Add / Edit dialog
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<StudentRecord | null>(null);
  const [fullName, setFullName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [classId, setClassId] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other' | ''>('');
  const [deleteTarget, setDeleteTarget] = useState<StudentRecord | null>(null);
  const [profileStudentId, setProfileStudentId] = useState<string | null>(null);
  const [resetTarget, setResetTarget] = useState<StudentRecord | null>(null);
  const [newPassword, setNewPassword] = useState('');

  // Individual / Batch-Selected Promote or Graduate Dialog
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [promoteTargets, setPromoteTargets] = useState<StudentRecord[]>([]);
  const [promoteAction, setPromoteAction] = useState<'promote' | 'graduate'>('promote');
  const [promoteTargetClassId, setPromoteTargetClassId] = useState('');
  const [rollStrategy, setRollStrategy] = useState<'keep_or_next' | 'append_sequential'>(
    'keep_or_next'
  );
  const [promoteNote, setPromoteNote] = useState('');
  const [promoting, setPromoting] = useState(false);

  // School-Wide Academic Year Rollover Dialog
  const [rolloverOpen, setRolloverOpen] = useState(false);
  const [rolloverMappings, setRolloverMappings] = useState<Record<string, string>>({});
  const [advanceSession, setAdvanceSession] = useState(true);
  const [nextAcademicSession, setNextAcademicSession] = useState('');
  const [rolloverNote, setRolloverNote] = useState('Academic Year Rollover');
  const [rollingOver, setRollingOver] = useState(false);

  const loadData = useCallback(async () => {
    if (!activeSchool) return;
    setLoading(true);
    try {
      const [stRes, clsRes] = await Promise.all([
        apiRequest<{ students: StudentRecord[] }>(`/api/students?schoolId=${activeSchool._id}`),
        apiRequest<{ classes: ClassRoom[] }>(`/api/classes?schoolId=${activeSchool._id}`),
      ]);
      setStudents(stRes.students);
      setClasses(clsRes.classes);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load students');
    } finally {
      setLoading(false);
    }
  }, [activeSchool]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Prune selections that are no longer active
  useEffect(() => {
    const activeSet = new Set(students.filter((s) => s.status === 'active').map((s) => s._id));
    setSelectedIds((prev) => {
      const next = prev.filter((id) => activeSet.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [students]);

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'active'),
    [students]
  );
  const graduatedStudents = useMemo(
    () => students.filter((s) => s.status === 'graduated'),
    [students]
  );

  const descendingClasses = useMemo(() => sortClassesDescending(classes), [classes]);

  const openCreate = () => {
    setEditing(null);
    setFullName('');
    setRollNumber('');
    setStudentCode('');
    setStudentEmail('');
    setStudentPassword('');
    setClassId(classFilter !== 'all' ? classFilter : classes[0]?._id || '');
    setGuardianName('');
    setGuardianPhone('');
    setGender('');
    setOpen(true);
  };

  const openEdit = (st: StudentRecord) => {
    setEditing(st);
    setFullName(st.fullName);
    setRollNumber(st.rollNumber);
    setStudentCode(st.studentCode || '');
    setStudentEmail(st.email || '');
    setStudentPassword('');
    setClassId(st.classId ? (typeof st.classId === 'string' ? st.classId : st.classId._id) : '');
    setGuardianName(st.guardianName || '');
    setGuardianPhone(st.guardianPhone || '');
    setGender(st.gender || '');
    setOpen(true);
  };

  const openPromoteDialog = (
    targets: StudentRecord[],
    preferredAction?: 'promote' | 'graduate'
  ) => {
    if (targets.length === 0) return;
    const sourceClassIds = [
      ...new Set(
        targets
          .map((s) => (s.classId ? (typeof s.classId === 'string' ? s.classId : s.classId._id) : ''))
          .filter(Boolean)
      ),
    ];

    let defaultTargetClass = '';
    let resolvedAction: 'promote' | 'graduate' = preferredAction || 'promote';

    if (sourceClassIds.length === 1) {
      const srcObj = classes.find((c) => c._id === sourceClassIds[0]);
      if (srcObj) {
        const suggested = suggestNextTarget(srcObj, classes);
        if (suggested === 'graduate') {
          if (!preferredAction) resolvedAction = 'graduate';
          defaultTargetClass = classes.find((c) => c._id !== srcObj._id)?._id || '';
        } else {
          defaultTargetClass = suggested;
        }
      }
    } else {
      defaultTargetClass = classes[0]?._id || '';
    }

    setPromoteTargets(targets);
    setPromoteAction(resolvedAction);
    setPromoteTargetClassId(defaultTargetClass);
    setRollStrategy('keep_or_next');
    setPromoteNote('');
    setPromoteOpen(true);
  };

  const openRolloverDialog = () => {
    const initialMap: Record<string, string> = {};
    for (const cls of descendingClasses) {
      initialMap[cls._id] = suggestNextTarget(cls, classes);
    }
    setRolloverMappings(initialMap);
    setAdvanceSession(true);
    setNextAcademicSession(computeNextSessionLabel(activeSchool?.academicSession || '2026-27'));
    setRolloverNote('Academic Year Rollover');
    setRolloverOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSchool) return;
    try {
      const payload: Record<string, unknown> = {
        schoolId: activeSchool._id,
        classId,
        fullName: fullName.trim(),
        rollNumber: rollNumber.trim(),
        guardianName: guardianName.trim(),
        guardianPhone: guardianPhone.trim(),
        gender,
        email: studentEmail.trim(),
      };
      if (studentCode.trim()) {
        payload.studentCode = studentCode.trim().toUpperCase();
      }
      if (!editing && studentPassword.trim()) {
        payload.password = studentPassword.trim();
      }
      if (editing) {
        await apiRequest(`/api/students/${editing._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success(`Updated ${fullName.trim()}`);
      } else {
        await apiRequest('/api/students', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(`Enrolled ${fullName.trim()}`);
      }
      setOpen(false);
      await Promise.all([loadData(), refreshSchools()]);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to save student');
    }
  };

  const handlePromoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSchool || promoteTargets.length === 0) return;
    setPromoting(true);
    try {
      const res = await apiRequest<PromoteStudentsResponse>('/api/students/promote', {
        method: 'POST',
        body: JSON.stringify({
          schoolId: activeSchool._id,
          studentIds: promoteTargets.map((s) => s._id),
          action: promoteAction,
          ...(promoteAction === 'promote'
            ? { targetClassId: promoteTargetClassId, rollStrategy }
            : {}),
          note: promoteNote.trim(),
        }),
      });

      const renamedRolls = res.results.filter((r) => r.rollChanged).length;
      if (res.action === 'graduate') {
        toast.success(
          `Graduated ${res.graduatedCount} student${res.graduatedCount === 1 ? '' : 's'} to Alumni (${res.academicSession})`
        );
      } else {
        const suffix = renamedRolls > 0 ? ` · ${renamedRolls} roll # renumbered to prevent conflicts` : '';
        toast.success(
          `Promoted ${res.promotedCount} student${res.promotedCount === 1 ? '' : 's'}${suffix}`
        );
      }

      setPromoteOpen(false);
      setSelectedIds([]);
      await Promise.all([loadData(), refreshSchools()]);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Promotion failed');
    } finally {
      setPromoting(false);
    }
  };

  const handleRolloverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSchool) return;
    setRollingOver(true);
    try {
      const mappings = descendingClasses.map((cls) => {
        const dest = rolloverMappings[cls._id] || 'skip';
        if (dest === 'graduate') {
          return { fromClassId: cls._id, action: 'graduate' as const };
        }
        if (dest === 'skip') {
          return { fromClassId: cls._id, action: 'skip' as const };
        }
        return { fromClassId: cls._id, action: 'promote' as const, targetClassId: dest };
      });

      const res = await apiRequest<RolloverAcademicYearResponse>('/api/students/rollover', {
        method: 'POST',
        body: JSON.stringify({
          schoolId: activeSchool._id,
          mappings,
          advanceSession,
          nextAcademicSession: nextAcademicSession.trim(),
          note: rolloverNote.trim() || 'Academic Year Rollover',
        }),
      });

      toast.success(
        `Year Rollover complete (${res.academicSession}): ${res.promotedCount} promoted, ${res.graduatedCount} graduated.`
      );
      setRolloverOpen(false);
      setSelectedIds([]);
      setClassFilter('all');
      await Promise.all([loadData(), refreshSchools()]);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Academic year rollover failed');
    } finally {
      setRollingOver(false);
    }
  };

  const handleResetStudentPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    try {
      await apiRequest(`/api/students/${resetTarget._id}/reset-password`, {
        method: 'PATCH',
        body: JSON.stringify({ password: newPassword }),
      });
      toast.success(`Password updated for ${resetTarget.fullName}`);
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to reset password');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/students/${deleteTarget._id}`, { method: 'DELETE' });
      toast.success(`Removed ${deleteTarget.fullName}`);
      setDeleteTarget(null);
      await Promise.all([loadData(), refreshSchools()]);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Delete failed');
    }
  };

  const filtered = useMemo(() => {
    const sourceList = statusTab === 'active' ? activeStudents : graduatedStudents;
    const q = search.trim().toLowerCase();
    return sourceList.filter((st) => {
      const stClassId = st.classId
        ? typeof st.classId === 'string'
          ? st.classId
          : st.classId._id
        : '';
      const matchesClass = statusTab === 'graduated' || classFilter === 'all' || stClassId === classFilter;
      const matchesQuery =
        !q ||
        st.fullName.toLowerCase().includes(q) ||
        st.rollNumber.toLowerCase().includes(q) ||
        (st.studentCode || '').toLowerCase().includes(q) ||
        (st.guardianName || '').toLowerCase().includes(q) ||
        (st.graduatedFromClass || '').toLowerCase().includes(q);
      return matchesClass && matchesQuery;
    });
  }, [activeStudents, graduatedStudents, statusTab, classFilter, search]);

  const {
    pageItems: pagedStudents,
    currentPage,
    pageSize,
    totalItems,
    setCurrentPage,
    setPageSize,
  } = usePagination(filtered, 10);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusTab, classFilter, search, setCurrentPage]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedStudentsList = useMemo(
    () => activeStudents.filter((s) => selectedSet.has(s._id)),
    [activeStudents, selectedSet]
  );

  const pageActiveIds = useMemo(
    () => (statusTab === 'active' ? pagedStudents.map((s) => s._id) : []),
    [statusTab, pagedStudents]
  );
  const allPageSelected =
    pageActiveIds.length > 0 && pageActiveIds.every((id) => selectedSet.has(id));

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectPage = () => {
    if (allPageSelected) {
      const pageSet = new Set(pageActiveIds);
      setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
    } else {
      setSelectedIds((prev) => [...new Set([...prev, ...pageActiveIds])]);
    }
  };

  const selectAllFiltered = () => {
    setSelectedIds(filtered.map((s) => s._id));
  };

  // Source classes present among targets when promoting individually/batch
  const promoteSingleSourceId = useMemo(() => {
    const ids = [
      ...new Set(
        promoteTargets
          .map((s) => (s.classId ? (typeof s.classId === 'string' ? s.classId : s.classId._id) : ''))
          .filter(Boolean)
      ),
    ];
    return ids.length === 1 ? ids[0] : null;
  }, [promoteTargets]);

  const rolloverPreview = useMemo(() => {
    let promoteTotal = 0;
    let graduateTotal = 0;
    let skipTotal = 0;
    for (const cls of descendingClasses) {
      const count = cls.studentCount ?? 0;
      const dest = rolloverMappings[cls._id] || 'skip';
      if (dest === 'graduate') graduateTotal += count;
      else if (dest === 'skip') skipTotal += count;
      else promoteTotal += count;
    }
    return { promoteTotal, graduateTotal, skipTotal };
  }, [descendingClasses, rolloverMappings]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Students Roster</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Enroll students, promote classes one-by-one or in batches, manage alumni graduation, and control portal access.
          </p>
        </div>
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            onClick={openRolloverDialog}
            disabled={classes.length === 0}
            className="whitespace-nowrap"
          >
            <GraduationCap className="h-4 w-4 text-cobalt" />
            Promote / Year Rollover
          </Button>
          <Button onClick={openCreate} disabled={classes.length === 0} className="whitespace-nowrap">
            <Plus className="h-4 w-4" />
            Add student
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between rounded-xl border border-line bg-surface p-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center rounded-lg border border-line bg-ground p-0.5">
            <button
              type="button"
              onClick={() => {
                setStatusTab('active');
                setSelectedIds([]);
              }}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                statusTab === 'active'
                  ? 'bg-cobalt text-white'
                  : 'text-ink-secondary hover:text-ink'
              )}
            >
              Active ({activeStudents.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusTab('graduated');
                setSelectedIds([]);
              }}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                statusTab === 'graduated'
                  ? 'bg-cobalt text-white'
                  : 'text-ink-secondary hover:text-ink'
              )}
            >
              Graduated / Alumni ({graduatedStudents.length})
            </button>
          </div>

          {statusTab === 'active' && (
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger className="w-[210px]">
                <SelectValue placeholder="Filter by class" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All classes ({activeStudents.length})</SelectItem>
                {classes.map((cls) => (
                  <SelectItem key={cls._id} value={cls._id}>
                    {`${cls.name}-${cls.section} (${cls.studentCount ?? 0})`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, roll #, ID, guardian"
            className="pl-9"
          />
        </div>
      </div>

      {/* Contextual Batch Promotion Bar */}
      {statusTab === 'active' && selectedIds.length > 0 && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-cobalt/30 bg-cobalt-soft px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink">
            <span className="inline-flex h-5 items-center rounded-md bg-cobalt px-2 text-[11px] font-semibold text-white tabular">
              {selectedIds.length} selected
            </span>
            {filtered.length > selectedIds.length && (
              <button
                type="button"
                onClick={selectAllFiltered}
                className="text-cobalt hover:underline font-medium"
              >
                Select all {filtered.length} matching students
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              onClick={() => openPromoteDialog(selectedStudentsList, 'promote')}
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              Promote selected
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openPromoteDialog(selectedStudentsList, 'graduate')}
            >
              <GraduationCap className="h-3.5 w-3.5 text-ok" />
              Graduate selected
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedIds([])}
            >
              Clear
            </Button>
          </div>
        </div>
      )}

      {/* Roster Table */}
      <div className="rounded-xl border border-line bg-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-ground text-xs font-medium text-ink-secondary whitespace-nowrap">
                {statusTab === 'active' && (
                  <th className="w-9 px-3 py-3">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={toggleSelectPage}
                      aria-label="Select all students on current page"
                      className="h-4 w-4 rounded border-line text-cobalt accent-cobalt cursor-pointer"
                    />
                  </th>
                )}
                <th className="px-3 py-3">Roll #</th>
                <th className="px-3 py-3">Student name</th>
                <th className="px-3 py-3">Login ID</th>
                <th className="px-3 py-3">
                  {statusTab === 'active' ? 'Class' : 'Graduation Record'}
                </th>
                <th className="px-3 py-3">Guardian</th>
                <th className="px-3 py-3">Contact</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td
                    colSpan={statusTab === 'active' ? 8 : 7}
                    className="px-4 py-8 text-center text-sm text-ink-muted"
                  >
                    Loading roster...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={statusTab === 'active' ? 8 : 7}
                    className="px-4 py-10 text-center text-sm text-ink-muted"
                  >
                    {statusTab === 'active'
                      ? 'No active students found in this filter. Click "Add student" to enroll one.'
                      : 'No graduated alumni records yet.'}
                  </td>
                </tr>
              ) : (
                pagedStudents.map((st) => {
                  const clsObj = st.classId && typeof st.classId !== 'string' ? st.classId : null;
                  const isChecked = selectedSet.has(st._id);
                  return (
                    <tr
                      key={st._id}
                      className={cn(
                        'transition-colors',
                        isChecked ? 'bg-cobalt-soft/40' : 'hover:bg-ground/60'
                      )}
                    >
                      {statusTab === 'active' && (
                        <td className="px-3 py-3">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectRow(st._id)}
                            aria-label={`Select ${st.fullName}`}
                            className="h-4 w-4 rounded border-line text-cobalt accent-cobalt cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="px-3 py-3 text-xs font-semibold text-ink-secondary tabular whitespace-nowrap">
                        {st.rollNumber}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setProfileStudentId(st._id)}
                          className="font-medium text-ink hover:text-cobalt hover:underline text-left"
                        >
                          {st.fullName}
                        </button>
                      </td>
                      <td className="px-3 py-3 text-xs text-ink-secondary tabular">
                        <p className="font-medium text-ink whitespace-nowrap">{st.studentCode || '—'}</p>
                        {st.email && <p className="text-[11px] text-ink-muted truncate max-w-[200px]">{st.email}</p>}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {st.status === 'graduated' ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="ok">Graduated</Badge>
                            {st.graduatedFromClass && (
                              <span className="text-xs text-ink-secondary">
                                {st.graduatedFromClass}
                                {st.graduatedSession ? ` (${st.graduatedSession})` : ''}
                              </span>
                            )}
                          </div>
                        ) : (
                          <Badge variant="neutral">
                            {clsObj ? `${clsObj.name}-${clsObj.section}` : 'Class'}
                          </Badge>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs text-ink-secondary whitespace-nowrap">
                        {st.guardianName || '—'}
                      </td>
                      <td className="px-3 py-3 text-xs text-ink-secondary tabular whitespace-nowrap">
                        {st.guardianPhone || '—'}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <Button
                            variant="ghost"
                            size="iconSm"
                            onClick={() => setProfileStudentId(st._id)}
                            aria-label={`View profile for ${st.fullName}`}
                            title="View full student profile"
                          >
                            <Eye className="h-3.5 w-3.5 text-cobalt" />
                          </Button>
                          {st.status === 'active' && (
                            <Button
                              variant="ghost"
                              size="iconSm"
                              onClick={() => openPromoteDialog([st])}
                              aria-label={`Promote ${st.fullName}`}
                              title="Promote or graduate student"
                            >
                              <ArrowUpRight className="h-3.5 w-3.5 text-ok" />
                            </Button>
                          )}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="iconSm"
                                aria-label={`More actions for ${st.fullName}`}
                                title="More actions"
                              >
                                <MoreHorizontal className="h-3.5 w-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent>
                              {st.status === 'active' && (
                                <>
                                  <DropdownMenuItem onSelect={() => openEdit(st)}>
                                    <Pencil className="h-3.5 w-3.5 text-ink-secondary" />
                                    Edit student
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onSelect={() => {
                                      setResetTarget(st);
                                      setNewPassword('');
                                    }}
                                  >
                                    <KeyRound className="h-3.5 w-3.5 text-ink-secondary" />
                                    Reset password
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                </>
                              )}
                              <DropdownMenuItem
                                onSelect={() => setDeleteTarget(st)}
                                className="text-err focus:bg-err-soft focus:text-err"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete student
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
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
            itemLabel={statusTab === 'active' ? 'students' : 'alumni'}
          />
        )}
      </div>

      {/* Add / Edit Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title={editing ? 'Edit student record' : 'Enroll student'}
          description="Assign a student to a class with their roll number and guardian contact."
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <Label htmlFor="st-name">Student full name</Label>
                <Input
                  id="st-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Aarav Kulkarni"
                  required
                />
              </div>
              <div>
                <Label htmlFor="st-roll">Roll number</Label>
                <Input
                  id="st-roll"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="e.g. 10"
                  required
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <Label>Class</Label>
                <Select value={classId} onValueChange={setClassId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((cls) => (
                      <SelectItem key={cls._id} value={cls._id}>
                        {`${cls.name}-${cls.section}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Gender (optional)</Label>
                <Select
                  value={gender || 'unspecified'}
                  onValueChange={(v) =>
                    setGender(v === 'unspecified' ? '' : (v as 'male' | 'female' | 'other'))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unspecified">Unspecified</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <Label htmlFor="st-gname">Guardian name</Label>
                <Input
                  id="st-gname"
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  placeholder="Parent or guardian"
                />
              </div>
              <div>
                <Label htmlFor="st-gphone">Guardian phone</Label>
                <Input
                  id="st-gphone"
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  placeholder="9876543210"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5 border-t border-line pt-3">
              <div>
                <Label htmlFor="st-code">Student login ID (auto if blank)</Label>
                <Input
                  id="st-code"
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value.toUpperCase())}
                  placeholder="e.g. OAK-GRADE1A-10"
                />
              </div>
              <div>
                <Label htmlFor="st-email">Student email (optional)</Label>
                <Input
                  id="st-email"
                  type="email"
                  value={studentEmail}
                  onChange={(e) => setStudentEmail(e.target.value)}
                  placeholder="aarav@oakridge.edu"
                />
              </div>
            </div>

            {!editing && (
              <div>
                <Label htmlFor="st-pass">Initial password (default Student@123)</Label>
                <PasswordInput
                  id="st-pass"
                  value={studentPassword}
                  onChange={(e) => setStudentPassword(e.target.value)}
                  placeholder="Leave blank for Student@123"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">{editing ? 'Save changes' : 'Enroll student'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Individual / Batch Promote or Graduate Dialog */}
      <Dialog open={promoteOpen} onOpenChange={setPromoteOpen}>
        <DialogContent
          className="max-w-lg"
          title={
            promoteTargets.length === 1
              ? `Promote ${promoteTargets[0]?.fullName}`
              : `Promote ${promoteTargets.length} Selected Students`
          }
          description="Move student(s) to their next grade or graduate final-year students to Alumni. Past attendance remains intact."
        >
          <form onSubmit={handlePromoteSubmit} className="space-y-4">
            {/* Target Student Chips */}
            <div className="rounded-lg border border-line bg-ground p-3">
              <p className="text-xs font-medium text-ink-secondary mb-2">
                Selected student{promoteTargets.length === 1 ? '' : 's'} ({promoteTargets.length}):
              </p>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {promoteTargets.map((st) => {
                  const clsObj = st.classId && typeof st.classId !== 'string' ? st.classId : null;
                  return (
                    <span
                      key={st._id}
                      className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-0.5 text-xs text-ink"
                    >
                      <span className="font-medium">{st.fullName}</span>
                      <span className="text-ink-muted tabular">
                        ({clsObj ? `${clsObj.name}-${clsObj.section}` : 'Class'} · #{st.rollNumber})
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Action Mode */}
            <div>
              <Label>Progression action</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPromoteAction('promote')}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors',
                    promoteAction === 'promote'
                      ? 'border-cobalt bg-cobalt text-white'
                      : 'border-line bg-surface text-ink-secondary hover:text-ink'
                  )}
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                  Promote to next class
                </button>
                <button
                  type="button"
                  onClick={() => setPromoteAction('graduate')}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors',
                    promoteAction === 'graduate'
                      ? 'border-ok bg-ok text-white'
                      : 'border-line bg-surface text-ink-secondary hover:text-ink'
                  )}
                >
                  <GraduationCap className="h-3.5 w-3.5" />
                  Graduate / Alumni
                </button>
              </div>
            </div>

            {promoteAction === 'promote' ? (
              <>
                <div>
                  <Label>Destination class</Label>
                  <Select value={promoteTargetClassId} onValueChange={setPromoteTargetClassId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose destination class" />
                    </SelectTrigger>
                    <SelectContent>
                      {classes
                        .filter((cls) => cls._id !== promoteSingleSourceId)
                        .map((cls) => (
                          <SelectItem key={cls._id} value={cls._id}>
                            {`${cls.name}-${cls.section} (${cls.studentCount ?? 0} students)`}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Roll number handling</Label>
                  <Select
                    value={rollStrategy}
                    onValueChange={(v) =>
                      setRollStrategy(v as 'keep_or_next' | 'append_sequential')
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="keep_or_next">
                        Keep roll # if free, auto-renumber conflicts
                      </SelectItem>
                      <SelectItem value="append_sequential">
                        Assign new sequential roll numbers
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            ) : (
              <div className="rounded-lg border border-ok-border bg-ok-soft px-3.5 py-2.5 text-xs text-ok">
                Graduated students move to the <strong>Graduated / Alumni</strong> archive, retain
                their full historical attendance log, and cannot sign in to active class rosters.
              </div>
            )}

            <div>
              <Label htmlFor="promote-note">Remark (optional)</Label>
              <Input
                id="promote-note"
                value={promoteNote}
                onChange={(e) => setPromoteNote(e.target.value)}
                placeholder="e.g. Passed Annual Exam 2026-27"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setPromoteOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  promoting || (promoteAction === 'promote' && !promoteTargetClassId)
                }
              >
                <Check className="h-3.5 w-3.5" />
                {promoting
                  ? 'Processing...'
                  : promoteAction === 'graduate'
                  ? 'Confirm Graduation'
                  : 'Confirm Promotion'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Academic Year Rollover Dialog (Top-Down Whole School) */}
      <Dialog open={rolloverOpen} onOpenChange={setRolloverOpen}>
        <DialogContent
          className="max-w-2xl"
          title="Academic Year Rollover (Top-Down Promotion)"
          description="Promote every class top-down in one atomic step without double-jumping or roll number collisions."
        >
          <form onSubmit={handleRolloverSubmit} className="space-y-4">
            <div className="rounded-xl border border-line overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-ground text-ink-secondary">
                      <th className="px-3.5 py-2.5">Current Class</th>
                      <th className="px-3.5 py-2.5">Active</th>
                      <th className="px-3.5 py-2.5">Next Year Destination</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {descendingClasses.map((cls) => (
                      <tr key={cls._id} className="hover:bg-ground/40">
                        <td className="px-3.5 py-2.5 font-semibold text-ink">
                          {cls.name}-{cls.section}
                          {cls.academicYear ? (
                            <span className="ml-1.5 font-normal text-ink-muted">
                              ({cls.academicYear})
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3.5 py-2.5 tabular text-ink-secondary">
                          {cls.studentCount ?? 0} students
                        </td>
                        <td className="px-3.5 py-2">
                          <div className="flex items-center gap-2">
                            <ArrowRight className="h-3.5 w-3.5 text-ink-muted shrink-0" />
                            <Select
                              value={rolloverMappings[cls._id] || 'skip'}
                              onValueChange={(val) =>
                                setRolloverMappings((prev) => ({ ...prev, [cls._id]: val }))
                              }
                            >
                              <SelectTrigger className="h-8 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="graduate">
                                  Graduate / Alumni (Pass Out)
                                </SelectItem>
                                <SelectItem value="skip">
                                  Skip (Keep in current class)
                                </SelectItem>
                                {classes
                                  .filter((target) => target._id !== cls._id)
                                  .map((target) => (
                                    <SelectItem key={target._id} value={target._id}>
                                      {`Promote to ${target.name}-${target.section}`}
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5 items-end rounded-lg border border-line bg-ground p-3">
              <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={advanceSession}
                  onChange={(e) => setAdvanceSession(e.target.checked)}
                  className="h-4 w-4 rounded border-line accent-cobalt"
                />
                <span>Advance school academic session</span>
              </label>
              <div>
                <Label htmlFor="next-session">Target session</Label>
                <Input
                  id="next-session"
                  value={nextAcademicSession}
                  onChange={(e) => setNextAcademicSession(e.target.value)}
                  disabled={!advanceSession}
                  placeholder="2027-28"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <Label htmlFor="rollover-note">Rollover remark</Label>
                <Input
                  id="rollover-note"
                  value={rolloverNote}
                  onChange={(e) => setRolloverNote(e.target.value)}
                  placeholder="Academic Year Rollover"
                />
              </div>
              <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink-secondary flex flex-col justify-center tabular">
                <span>
                  <strong className="text-cobalt">{rolloverPreview.promoteTotal}</strong> to promote ·{' '}
                  <strong className="text-ok">{rolloverPreview.graduateTotal}</strong> to graduate
                </span>
                <span className="text-[11px] text-ink-muted">
                  Attendance logs & promotion history stay preserved
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setRolloverOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  rollingOver ||
                  (rolloverPreview.promoteTotal === 0 && rolloverPreview.graduateTotal === 0)
                }
              >
                <GraduationCap className="h-4 w-4" />
                {rollingOver ? 'Rolling over...' : 'Run Year Rollover'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reset Student Password Dialog */}
      <Dialog open={Boolean(resetTarget)} onOpenChange={(o) => !o && setResetTarget(null)}>
        <DialogContent
          title={`Reset password for ${resetTarget?.fullName || ''}`}
          description={`Login ID: ${resetTarget?.studentCode || 'Student'}`}
        >
          <form onSubmit={handleResetStudentPassword} className="space-y-4">
            <div>
              <Label htmlFor="st-new-pass">New password</Label>
              <PasswordInput
                id="st-new-pass"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setResetTarget(null)}>
                Cancel
              </Button>
              <Button type="submit">Update password</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <StudentProfileSheet
        studentId={profileStudentId}
        onClose={() => setProfileStudentId(null)}
      />

      {/* Delete Student Confirmation */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent
          title={`Delete ${deleteTarget?.fullName || ''}?`}
          description="This permanently removes the student from the class roster."
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button type="button" variant="danger" onClick={handleDelete}>
              Delete student
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
