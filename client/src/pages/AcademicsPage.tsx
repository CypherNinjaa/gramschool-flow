import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, CalendarRange, Pencil, Plus, Trash2, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, ApiError } from '@/lib/api';
import { SUBJECT_PALETTE, cn } from '@/lib/utils';
import type { ClassRoom, Subject, SubjectColorToken, TeacherRecord } from '@/types/domain';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { PaginationBar, usePagination } from '@/components/ui/PaginationBar';

const COLOR_TOKENS: SubjectColorToken[] = ['cobalt', 'teal', 'plum', 'ochre', 'forest', 'coral'];

export const AcademicsPage: React.FC = () => {
  const { activeSchool } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'classes' | 'subjects'>('classes');
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Class dialog
  const [classDialogOpen, setClassDialogOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [className, setClassName] = useState('');
  const [classSection, setClassSection] = useState('A');
  const [roomNumber, setRoomNumber] = useState('');
  const [classTeacherId, setClassTeacherId] = useState<string>('none');

  // Subject dialog
  const [subDialogOpen, setSubDialogOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subject | null>(null);
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subColor, setSubColor] = useState<SubjectColorToken>('cobalt');
  const [subTargetPeriods, setSubTargetPeriods] = useState(5);

  const loadAll = useCallback(async () => {
    if (!activeSchool) return;
    setLoading(true);
    try {
      const [cRes, sRes, tRes] = await Promise.all([
        apiRequest<{ classes: ClassRoom[] }>(`/api/classes?schoolId=${activeSchool._id}`),
        apiRequest<{ subjects: Subject[] }>(`/api/subjects?schoolId=${activeSchool._id}`),
        apiRequest<{ teachers: TeacherRecord[] }>(`/api/teachers?schoolId=${activeSchool._id}`),
      ]);
      setClasses(cRes.classes);
      setSubjects(sRes.subjects);
      setTeachers(tRes.teachers);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load academic records');
    } finally {
      setLoading(false);
    }
  }, [activeSchool]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Class CRUD
  const openClassCreate = () => {
    setEditingClass(null);
    setClassName('');
    setClassSection('A');
    setRoomNumber('');
    setClassTeacherId('none');
    setClassDialogOpen(true);
  };

  const openClassEdit = (cls: ClassRoom) => {
    setEditingClass(cls);
    setClassName(cls.name);
    setClassSection(cls.section);
    setRoomNumber(cls.roomNumber || '');
    setClassTeacherId(cls.classTeacherId?._id || 'none');
    setClassDialogOpen(true);
  };

  const saveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSchool) return;
    try {
      const payload = {
        schoolId: activeSchool._id,
        name: className.trim(),
        section: classSection.trim() || 'A',
        roomNumber: roomNumber.trim(),
        academicYear: activeSchool.academicSession,
        classTeacherId: classTeacherId === 'none' ? null : classTeacherId,
      };
      if (editingClass) {
        await apiRequest(`/api/classes/${editingClass._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success(`Updated ${payload.name}-${payload.section}`);
      } else {
        await apiRequest('/api/classes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(`Created ${payload.name}-${payload.section}`);
      }
      setClassDialogOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to save class');
    }
  };

  const handleAssignClassTeacher = async (clsId: string, teacherId: string) => {
    try {
      await apiRequest(`/api/classes/${clsId}/class-teacher`, {
        method: 'PATCH',
        body: JSON.stringify({ classTeacherId: teacherId === 'none' ? null : teacherId }),
      });
      toast.success('Class Teacher assignment updated');
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to assign Class Teacher');
    }
  };

  const deleteClass = async (cls: ClassRoom) => {
    if (!window.confirm(`Delete ${cls.name}-${cls.section}, its students, and its schedule slots?`)) {
      return;
    }
    try {
      await apiRequest(`/api/classes/${cls._id}`, { method: 'DELETE' });
      toast.success(`Deleted ${cls.name}-${cls.section}`);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Delete failed');
    }
  };

  // Subject CRUD
  const openSubCreate = () => {
    setEditingSub(null);
    setSubName('');
    setSubCode('');
    setSubColor('cobalt');
    setSubTargetPeriods(5);
    setSubDialogOpen(true);
  };

  const openSubEdit = (s: Subject) => {
    setEditingSub(s);
    setSubName(s.name);
    setSubCode(s.code);
    setSubColor(s.colorToken);
    setSubTargetPeriods(s.weeklyTargetPeriods);
    setSubDialogOpen(true);
  };

  const saveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSchool) return;
    try {
      const payload = {
        schoolId: activeSchool._id,
        name: subName.trim(),
        code: subCode.trim().toUpperCase(),
        colorToken: subColor,
        weeklyTargetPeriods: Number(subTargetPeriods) || 5,
      };
      if (editingSub) {
        await apiRequest(`/api/subjects/${editingSub._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success(`Updated ${payload.name}`);
      } else {
        await apiRequest('/api/subjects', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(`Added subject ${payload.name}`);
      }
      setSubDialogOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to save subject');
    }
  };

  const deleteSubject = async (s: Subject) => {
    if (!window.confirm(`Delete subject ${s.name} and any timetable slots using it?`)) return;
    try {
      await apiRequest(`/api/subjects/${s._id}`, { method: 'DELETE' });
      toast.success(`Deleted ${s.name}`);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Delete failed');
    }
  };

  const activeTeachers = teachers.filter((t) => t.status === 'active');

  const classesPager = usePagination(classes, 10);
  const subjectsPager = usePagination(subjects, 10);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Classes & Subjects</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Assign one Class Teacher per class (attendance authority) and manage your curriculum subjects.
          </p>
        </div>
        {tab === 'classes' ? (
          <Button onClick={openClassCreate}>
            <Plus className="h-4 w-4" />
            Add class
          </Button>
        ) : (
          <Button onClick={openSubCreate}>
            <Plus className="h-4 w-4" />
            Add subject
          </Button>
        )}
      </div>

      {/* Motion Spring Tabs */}
      <div className="inline-flex rounded-xl border border-line bg-surface p-1">
        {(['classes', 'subjects'] as const).map((item) => {
          const active = tab === item;
          return (
            <button
              key={item}
              type="button"
              onClick={() => setTab(item)}
              className={cn(
                'relative rounded-lg px-4 py-1.5 text-sm font-medium transition-colors',
                active ? 'text-cobalt' : 'text-ink-secondary hover:text-ink'
              )}
            >
              {active && (
                <motion.span
                  layoutId="academics-tab-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-cobalt-soft border border-cobalt-border/70"
                />
              )}
              <span className="relative z-10 flex items-center gap-2">
                {item === 'classes' ? `Classes (${classes.length})` : `Subjects (${subjects.length})`}
              </span>
            </button>
          );
        })}
      </div>

      {tab === 'classes' ? (
        <div className="rounded-xl border border-line bg-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-ground text-xs font-medium text-ink-secondary">
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Room</th>
                  <th className="px-4 py-3">Class Teacher (Attendance Authority)</th>
                  <th className="px-4 py-3">Students</th>
                  <th className="px-4 py-3">Scheduled periods</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-ink-muted">
                      Loading classes...
                    </td>
                  </tr>
                ) : classes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-ink-muted">
                      No classes yet. Click "Add class" to create Grade 1-A.
                    </td>
                  </tr>
                ) : (
                  classesPager.pageItems.map((cls) => (
                    <tr key={cls._id} className="hover:bg-ground/60 transition-colors">
                      <td className="px-4 py-3.5 font-medium text-ink">
                        {cls.name}-{cls.section}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-ink-secondary tabular">
                        {cls.roomNumber || '—'}
                      </td>
                      <td className="px-4 py-3.5 min-w-[230px]">
                        <Select
                          value={cls.classTeacherId?._id || 'none'}
                          onValueChange={(val) => handleAssignClassTeacher(cls._id, val)}
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue placeholder="Assign Class Teacher" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Unassigned</SelectItem>
                            {activeTeachers.map((t) => {
                              const leadsOther =
                                t.assignedClass && t.assignedClass._id !== cls._id;
                              return (
                                <SelectItem
                                  key={t._id}
                                  value={t._id}
                                  disabled={Boolean(leadsOther)}
                                >
                                  {t.fullName}
                                  {leadsOther
                                    ? ` (Leads ${t.assignedClass!.name}-${t.assignedClass!.section})`
                                    : ''}
                                </SelectItem>
                              );
                            })}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-4 py-3.5 tabular text-xs font-medium text-ink">
                        {cls.studentCount ?? 0}
                      </td>
                      <td className="px-4 py-3.5 tabular text-xs text-ink-secondary">
                        {cls.scheduledPeriodsCount ?? 0} / wk
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate(`/schedule?classId=${cls._id}`)}
                          >
                            <CalendarRange className="h-3.5 w-3.5 text-cobalt" />
                            Timetable
                          </Button>
                          <Button
                            variant="ghost"
                            size="iconSm"
                            onClick={() => openClassEdit(cls)}
                            aria-label={`Edit ${cls.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="iconSm"
                            onClick={() => deleteClass(cls)}
                            aria-label={`Delete ${cls.name}`}
                            className="hover:text-err"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {!loading && classesPager.totalItems > 0 && (
            <PaginationBar
              totalItems={classesPager.totalItems}
              currentPage={classesPager.currentPage}
              pageSize={classesPager.pageSize}
              onPageChange={classesPager.setCurrentPage}
              onPageSizeChange={classesPager.setPageSize}
              itemLabel="classes"
            />
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-line bg-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-ground text-xs font-medium text-ink-secondary">
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Canvas tag</th>
                  <th className="px-4 py-3">Target periods / week</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {subjects.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm text-ink-muted">
                      No subjects defined yet. Add subjects so they appear on the Schedule Canvas.
                    </td>
                  </tr>
                ) : (
                  subjectsPager.pageItems.map((sub) => {
                    const palette = SUBJECT_PALETTE[sub.colorToken] || SUBJECT_PALETTE.cobalt;
                    return (
                      <tr key={sub._id} className="hover:bg-ground/60 transition-colors">
                        <td className="px-4 py-3.5 font-medium text-ink flex items-center gap-2.5">
                          <span className={cn('h-2.5 w-2.5 rounded-full', palette.dot)} />
                          {sub.name}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-medium text-ink-secondary tabular">
                          {sub.code}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium',
                              palette.bg,
                              palette.border,
                              palette.text
                            )}
                          >
                            {palette.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs tabular text-ink-secondary">
                          {sub.weeklyTargetPeriods} periods
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="iconSm"
                              onClick={() => openSubEdit(sub)}
                              aria-label={`Edit ${sub.name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="iconSm"
                              onClick={() => deleteSubject(sub)}
                              aria-label={`Delete ${sub.name}`}
                              className="hover:text-err"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {subjectsPager.totalItems > 0 && (
            <PaginationBar
              totalItems={subjectsPager.totalItems}
              currentPage={subjectsPager.currentPage}
              pageSize={subjectsPager.pageSize}
              onPageChange={subjectsPager.setCurrentPage}
              onPageSizeChange={subjectsPager.setPageSize}
              itemLabel="subjects"
            />
          )}
        </div>
      )}

      {/* Class Dialog */}
      <Dialog open={classDialogOpen} onOpenChange={setClassDialogOpen}>
        <DialogContent
          title={editingClass ? 'Edit class' : 'Add class'}
          description="Each class can have one designated Class Teacher who holds attendance authority."
        >
          <form onSubmit={saveClass} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <Label htmlFor="c-name">Class / Grade name</Label>
                <Input
                  id="c-name"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="e.g. Grade 5"
                  required
                />
              </div>
              <div>
                <Label htmlFor="c-sec">Section</Label>
                <Input
                  id="c-sec"
                  value={classSection}
                  onChange={(e) => setClassSection(e.target.value)}
                  placeholder="A"
                  required
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <Label htmlFor="c-room">Room number</Label>
                <Input
                  id="c-room"
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  placeholder="Rm 204"
                />
              </div>
              <div>
                <Label>Class Teacher (optional)</Label>
                <Select value={classTeacherId} onValueChange={setClassTeacherId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select Class Teacher" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unassigned</SelectItem>
                    {activeTeachers.map((t) => {
                      const leadsOther =
                        t.assignedClass && t.assignedClass._id !== editingClass?._id;
                      return (
                        <SelectItem key={t._id} value={t._id} disabled={Boolean(leadsOther)}>
                          {t.fullName}
                          {leadsOther ? ` (Leads ${t.assignedClass!.name}-${t.assignedClass!.section})` : ''}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setClassDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">{editingClass ? 'Save changes' : 'Create class'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Subject Dialog */}
      <Dialog open={subDialogOpen} onOpenChange={setSubDialogOpen}>
        <DialogContent
          title={editingSub ? 'Edit subject' : 'Add subject'}
          description="Assign a distinct canvas color so periods scan cleanly across the weekly timetable."
        >
          <form onSubmit={saveSubject} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <Label htmlFor="s-name">Subject name</Label>
                <Input
                  id="s-name"
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="e.g. Physics"
                  required
                />
              </div>
              <div>
                <Label htmlFor="s-code">Subject code</Label>
                <Input
                  id="s-code"
                  value={subCode}
                  onChange={(e) => setSubCode(e.target.value.toUpperCase())}
                  placeholder="PHY-201"
                  required
                />
              </div>
            </div>

            <div>
              <Label>Canvas color tag</Label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {COLOR_TOKENS.map((token) => {
                  const palette = SUBJECT_PALETTE[token];
                  const active = subColor === token;
                  return (
                    <button
                      key={token}
                      type="button"
                      onClick={() => setSubColor(token)}
                      className={cn(
                        'flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-all',
                        palette.bg,
                        palette.text,
                        active ? 'border-ink ring-2 ring-ink/20' : palette.border
                      )}
                    >
                      <span className={cn('h-2 w-2 rounded-full', palette.dot)} />
                      {palette.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <Label htmlFor="s-periods">Target weekly periods</Label>
              <Input
                id="s-periods"
                type="number"
                min={1}
                max={20}
                value={subTargetPeriods}
                onChange={(e) => setSubTargetPeriods(Number(e.target.value))}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setSubDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">{editingSub ? 'Save changes' : 'Add subject'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
