import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  KeyRound,
  MoreHorizontal,
  PauseCircle,
  Plus,
  Search,
  Trash2,
  UserCog,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, ApiError } from '@/lib/api';
import { SUBJECT_PALETTE, cn } from '@/lib/utils';
import type { Subject, TeacherRecord, TeacherStatus } from '@/types/domain';
import { Button } from '@/components/ui/Button';
import { Input, Label, PasswordInput } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/Popover';
import { PaginationBar, usePagination } from '@/components/ui/PaginationBar';

const STATUS_TABS: { value: 'all' | TeacherStatus; label: string }[] = [
  { value: 'all', label: 'All faculty' },
  { value: 'active', label: 'Active' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'deactivated', label: 'Deactivated' },
];

export const TeachersPage: React.FC = () => {
  const { activeSchool } = useAuth();
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | TeacherStatus>('all');
  const [search, setSearch] = useState('');

  // Create / Edit dialog state
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TeacherRecord | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // Password reset dialog
  const [resetTarget, setResetTarget] = useState<TeacherRecord | null>(null);
  const [newPassword, setNewPassword] = useState('');

  // Delete confirmation dialog
  const [deleteTarget, setDeleteTarget] = useState<TeacherRecord | null>(null);

  const loadData = useCallback(async () => {
    if (!activeSchool) return;
    setLoading(true);
    try {
      const [tRes, sRes] = await Promise.all([
        apiRequest<{ teachers: TeacherRecord[] }>(
          `/api/teachers?schoolId=${activeSchool._id}`
        ),
        apiRequest<{ subjects: Subject[] }>(`/api/subjects?schoolId=${activeSchool._id}`),
      ]);
      setTeachers(tRes.teachers);
      setSubjects(sRes.subjects);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load teachers');
    } finally {
      setLoading(false);
    }
  }, [activeSchool]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setFullName('');
    setEmail('');
    setEmployeeCode('');
    setPassword('');
    setPhone('');
    setSpecialization('');
    setSelectedSubjectIds([]);
    setFormOpen(true);
  };

  const openEdit = (t: TeacherRecord) => {
    setEditing(t);
    setFullName(t.fullName);
    setEmail(t.email);
    setEmployeeCode(t.employeeCode);
    setPassword('');
    setPhone(t.phone || '');
    setSpecialization(t.specialization || '');
    setSelectedSubjectIds(t.subjectIds.map((s) => s._id));
    setFormOpen(true);
  };

  const toggleSubject = (id: string) => {
    setSelectedSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSchool) return;
    setSaving(true);
    try {
      if (editing) {
        await apiRequest(`/api/teachers/${editing._id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            fullName: fullName.trim(),
            email: email.trim(),
            employeeCode: employeeCode.trim(),
            phone: phone.trim(),
            specialization: specialization.trim(),
            subjectIds: selectedSubjectIds,
          }),
        });
        toast.success(`Updated ${fullName.trim()}`);
      } else {
        await apiRequest('/api/teachers', {
          method: 'POST',
          body: JSON.stringify({
            schoolId: activeSchool._id,
            fullName: fullName.trim(),
            email: email.trim(),
            employeeCode: employeeCode.trim(),
            password,
            phone: phone.trim(),
            specialization: specialization.trim(),
            subjectIds: selectedSubjectIds,
          }),
        });
        toast.success(`Created teacher account for ${fullName.trim()}`);
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to save teacher');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (teacher: TeacherRecord, status: TeacherStatus) => {
    try {
      await apiRequest(`/api/teachers/${teacher._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const verb =
        status === 'blocked' ? 'Blocked' : status === 'deactivated' ? 'Deactivated' : 'Activated';
      toast.success(`${verb} ${teacher.fullName}`);
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Status update failed');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    try {
      await apiRequest(`/api/teachers/${resetTarget._id}/reset-password`, {
        method: 'PATCH',
        body: JSON.stringify({ password: newPassword }),
      });
      toast.success(`Password reset for ${resetTarget.fullName}`);
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Password reset failed');
    }
  };

  const handleDeleteTeacher = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/teachers/${deleteTarget._id}`, { method: 'DELETE' });
      toast.success(`Deleted ${deleteTarget.fullName}`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Delete failed');
    }
  };

  const filtered = teachers.filter((t) => {
    const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      t.fullName.toLowerCase().includes(q) ||
      t.email.toLowerCase().includes(q) ||
      t.employeeCode.toLowerCase().includes(q) ||
      (t.specialization || '').toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const {
    pageItems: pagedTeachers,
    currentPage,
    pageSize,
    totalItems,
    setCurrentPage,
    setPageSize,
  } = usePagination(filtered, 10);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, search, setCurrentPage]);

  const activeCount = teachers.filter((t) => t.status === 'active').length;
  const blockedCount = teachers.filter((t) => t.status === 'blocked').length;
  const deactivatedCount = teachers.filter((t) => t.status === 'deactivated').length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Teachers & Access Control</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Create teacher login credentials, manage teaching subjects, and control account status.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add teacher
        </Button>
      </div>

      {/* Compact Metric Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-line bg-surface px-4 py-3">
          <p className="text-xs text-ink-muted">Total faculty</p>
          <p className="mt-1 font-display text-xl font-semibold text-ink tabular">{teachers.length}</p>
        </div>
        <div className="rounded-xl border border-line bg-surface px-4 py-3">
          <p className="text-xs text-ink-muted">Active</p>
          <p className="mt-1 font-display text-xl font-semibold text-ok tabular">{activeCount}</p>
        </div>
        <div className="rounded-xl border border-line bg-surface px-4 py-3">
          <p className="text-xs text-ink-muted">Blocked</p>
          <p className="mt-1 font-display text-xl font-semibold text-err tabular">{blockedCount}</p>
        </div>
        <div className="rounded-xl border border-line bg-surface px-4 py-3">
          <p className="text-xs text-ink-muted">Deactivated</p>
          <p className="mt-1 font-display text-xl font-semibold text-warn tabular">{deactivatedCount}</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-line bg-surface p-3">
        <div className="flex flex-wrap items-center gap-1">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                statusFilter === tab.value
                  ? 'bg-cobalt text-white'
                  : 'text-ink-secondary hover:bg-subtle hover:text-ink'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ID, email..."
            className="pl-9"
          />
        </div>
      </div>

      {/* Teachers Table */}
      <div className="rounded-xl border border-line bg-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-ground text-xs font-medium text-ink-secondary">
                <th className="px-4 py-3">Teacher</th>
                <th className="px-4 py-3">Login ID</th>
                <th className="px-4 py-3">Subjects</th>
                <th className="px-4 py-3">Class Teacher</th>
                <th className="px-4 py-3">Weekly load</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={7} className="px-4 py-4">
                      <div className="h-5 w-full rounded bg-subtle animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-ink-muted">
                    No teachers match this filter. Click "Add teacher" to create a faculty account.
                  </td>
                </tr>
              ) : (
                pagedTeachers.map((t) => (
                  <tr key={t._id} className="hover:bg-ground/60 transition-colors">
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-ink">{t.fullName}</p>
                      <p className="text-xs text-ink-muted">{t.specialization || t.phone || 'Faculty'}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-xs font-medium text-ink tabular">{t.employeeCode}</p>
                      <p className="text-xs text-ink-muted">{t.email}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {t.subjectIds.length > 0 ? (
                          t.subjectIds.map((sub) => {
                            const palette = SUBJECT_PALETTE[sub.colorToken] || SUBJECT_PALETTE.cobalt;
                            return (
                              <span
                                key={sub._id}
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                                  palette.bg,
                                  palette.border,
                                  palette.text
                                )}
                              >
                                <span className={cn('h-1.5 w-1.5 rounded-full', palette.dot)} />
                                {sub.name}
                              </span>
                            );
                          })
                        ) : (
                          <span className="text-xs text-ink-muted">Unassigned</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {t.assignedClass ? (
                        <Badge variant="cobalt">
                          {t.assignedClass.name}-{t.assignedClass.section}
                        </Badge>
                      ) : (
                        <span className="text-xs text-ink-muted">Subject only</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 tabular text-xs font-medium text-ink-secondary">
                      {t.weeklyPeriodsCount} periods ({t.weeklyHours}h)
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        variant={
                          t.status === 'active'
                            ? 'ok'
                            : t.status === 'blocked'
                            ? 'err'
                            : 'warn'
                        }
                      >
                        {t.status === 'active'
                          ? 'Active'
                          : t.status === 'blocked'
                          ? 'Blocked'
                          : 'Deactivated'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="iconSm" aria-label={`Actions for ${t.fullName}`}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuItem onSelect={() => openEdit(t)}>
                            <UserCog className="h-3.5 w-3.5 text-ink-secondary" />
                            Edit profile
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => {
                              setResetTarget(t);
                              setNewPassword('');
                            }}
                          >
                            <KeyRound className="h-3.5 w-3.5 text-ink-secondary" />
                            Reset password
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {t.status !== 'active' && (
                            <DropdownMenuItem onSelect={() => handleStatusChange(t, 'active')}>
                              <CheckCircle2 className="h-3.5 w-3.5 text-ok" />
                              Activate account
                            </DropdownMenuItem>
                          )}
                          {t.status !== 'blocked' && (
                            <DropdownMenuItem onSelect={() => handleStatusChange(t, 'blocked')}>
                              <Ban className="h-3.5 w-3.5 text-err" />
                              Block login
                            </DropdownMenuItem>
                          )}
                          {t.status !== 'deactivated' && (
                            <DropdownMenuItem onSelect={() => handleStatusChange(t, 'deactivated')}>
                              <PauseCircle className="h-3.5 w-3.5 text-warn" />
                              Deactivate account
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onSelect={() => setDeleteTarget(t)}
                            className="text-err focus:bg-err-soft focus:text-err"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete teacher
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))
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
            itemLabel="teachers"
          />
        )}
      </div>

      {/* Add / Edit Teacher Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent
          title={editing ? 'Edit teacher profile' : 'Create teacher account'}
          description={
            editing
              ? 'Update faculty details and eligible teaching subjects.'
              : 'Issue login credentials for a teacher. They can sign in with their email or employee ID.'
          }
        >
          <form onSubmit={handleSaveTeacher} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <Label htmlFor="t-name">Full name</Label>
                <Input
                  id="t-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Sunita Rao"
                  required
                />
              </div>
              <div>
                <Label htmlFor="t-code">Employee ID</Label>
                <Input
                  id="t-code"
                  value={employeeCode}
                  onChange={(e) => setEmployeeCode(e.target.value.toUpperCase())}
                  placeholder="e.g. TCH-107"
                  required
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <Label htmlFor="t-email">Work email (login)</Label>
                <Input
                  id="t-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sunita@oakridge.edu"
                  required
                />
              </div>
              {!editing ? (
                <div>
                  <Label htmlFor="t-pass">Initial password</Label>
                  <PasswordInput
                    id="t-pass"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    minLength={6}
                    required
                  />
                </div>
              ) : (
                <div>
                  <Label htmlFor="t-phone">Phone</Label>
                  <Input
                    id="t-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                  />
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              {!editing && (
                <div>
                  <Label htmlFor="t-phone-create">Phone</Label>
                  <Input
                    id="t-phone-create"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                  />
                </div>
              )}
              <div className={editing ? 'sm:col-span-2' : ''}>
                <Label htmlFor="t-spec">Specialization</Label>
                <Input
                  id="t-spec"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  placeholder="e.g. Applied Mathematics"
                />
              </div>
            </div>

            <div>
              <Label>Teaching subjects</Label>
              <div className="flex flex-wrap gap-1.5 rounded-lg border border-line bg-ground p-2.5">
                {subjects.length === 0 ? (
                  <p className="text-xs text-ink-muted">Add subjects under Classes & Subjects first.</p>
                ) : (
                  subjects.map((sub) => {
                    const active = selectedSubjectIds.includes(sub._id);
                    return (
                      <button
                        key={sub._id}
                        type="button"
                        onClick={() => toggleSubject(sub._id)}
                        className={cn(
                          'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                          active
                            ? 'border-cobalt bg-cobalt text-white'
                            : 'border-line bg-surface text-ink-secondary hover:border-[#CBD5E1]'
                        )}
                      >
                        {sub.name}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : editing ? 'Save changes' : 'Create teacher'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog open={Boolean(resetTarget)} onOpenChange={(o) => !o && setResetTarget(null)}>
        <DialogContent
          title={`Reset password for ${resetTarget?.fullName || ''}`}
          description="Set a new password for this teacher account immediately."
        >
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <Label htmlFor="new-pass">New password</Label>
              <PasswordInput
                id="new-pass"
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

      {/* Delete Teacher Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent
          title={`Delete ${deleteTarget?.fullName || ''}?`}
          description="This permanently deletes the teacher account, clears their Class Teacher assignment (if any), and removes their scheduled timetable slots."
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button type="button" variant="danger" onClick={handleDeleteTeacher}>
              Delete teacher
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
