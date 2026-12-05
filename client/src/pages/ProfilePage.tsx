import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarRange, KeyRound, Pencil, Save } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, ApiError } from '@/lib/api';
import { DAY_NAMES_FULL, SUBJECT_PALETTE, cn } from '@/lib/utils';
import type { Subject } from '@/types/domain';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input, Label, PasswordInput } from '@/components/ui/Input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { Dialog, DialogContent } from '@/components/ui/Dialog';

export const ProfilePage: React.FC = () => {
  const { user, activeSchool, refreshUser } = useAuth();

  const [editOpen, setEditOpen] = useState(false);
  const [passOpen, setPassOpen] = useState(false);
  const [phone, setPhone] = useState(user?.phone || '');
  const [specialization, setSpecialization] = useState(user?.specialization || '');
  const [guardianPhone, setGuardianPhone] = useState(user?.guardianPhone || '');
  const [dateOfBirth, setDateOfBirth] = useState(user?.dateOfBirth || '');
  const [gender, setGender] = useState<'male' | 'female' | 'other' | ''>(user?.gender || '');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const isAdmin = user.role === 'admin';
  const isTeacher = user.role === 'teacher';
  const isStudent = user.role === 'student';

  const openEdit = () => {
    setPhone(user.phone || '');
    setSpecialization(user.specialization || '');
    setGuardianPhone(user.guardianPhone || '');
    setDateOfBirth(user.dateOfBirth || '');
    setGender(user.gender || '');
    setEditOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = isStudent
        ? { guardianPhone: guardianPhone.trim(), dateOfBirth: dateOfBirth.trim(), gender }
        : { phone: phone.trim(), specialization: specialization.trim() };

      await apiRequest('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      await refreshUser();
      setEditOpen(false);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setPassOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      toast.success('Password updated successfully');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to update password');
    } finally {
      setSaving(false);
    }
  };

  const schoolInfo = activeSchool || user.school;
  const subjectsList = Array.isArray(user.subjectIds)
    ? (user.subjectIds.filter((s) => typeof s !== 'string') as Subject[])
    : [];
  const weeklySlots = user.teachingStats?.weeklySlots || [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">My Profile</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Complete personal, school, and academic profile details in table view.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={openEdit}>
            <Pencil className="h-3.5 w-3.5" />
            Edit contact details
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setPassOpen(true)}>
            <KeyRound className="h-3.5 w-3.5" />
            Change password
          </Button>
        </div>
      </div>

      {/* Table 1: Personal, Login & Institution Details */}
      <div className="rounded-xl border border-line bg-surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-line bg-ground px-4 py-3">
          <h2 className="font-display text-sm font-semibold text-ink">
            Account & Personal Information
          </h2>
          <Badge variant={user.status === 'active' ? 'ok' : 'warn'} className="capitalize">
            {user.status}
          </Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <tbody className="divide-y divide-line">
              <tr>
                <th className="w-56 bg-ground/40 px-4 py-3 text-xs font-medium text-ink-secondary">
                  Full name
                </th>
                <td className="px-4 py-3 font-medium text-ink">{user.fullName}</td>
                <th className="w-52 bg-ground/40 px-4 py-3 text-xs font-medium text-ink-secondary">
                  {isStudent ? 'Student ID' : 'Employee ID'}
                </th>
                <td className="px-4 py-3 font-medium text-ink tabular">{user.employeeCode}</td>
              </tr>

              <tr>
                <th className="bg-ground/40 px-4 py-3 text-xs font-medium text-ink-secondary">
                  Role
                </th>
                <td className="px-4 py-3">
                  <Badge variant={isAdmin ? 'cobalt' : isTeacher ? 'ok' : 'neutral'} className="capitalize">
                    {isTeacher && user.assignedClass ? 'Class Teacher & Subject Faculty' : user.role}
                  </Badge>
                </td>
                <th className="bg-ground/40 px-4 py-3 text-xs font-medium text-ink-secondary">
                  Login email
                </th>
                <td className="px-4 py-3 text-ink">{user.email || '—'}</td>
              </tr>

              {isStudent ? (
                <>
                  <tr>
                    <th className="bg-ground/40 px-4 py-3 text-xs font-medium text-ink-secondary">
                      Roll number
                    </th>
                    <td className="px-4 py-3 text-ink tabular">{user.rollNumber || '—'}</td>
                    <th className="bg-ground/40 px-4 py-3 text-xs font-medium text-ink-secondary">
                      Class & Room
                    </th>
                    <td className="px-4 py-3 text-ink">
                      {user.assignedClass
                        ? `${user.assignedClass.name}-${user.assignedClass.section} (Room ${user.assignedClass.roomNumber || '—'})`
                        : '—'}
                    </td>
                  </tr>
                  <tr>
                    <th className="bg-ground/40 px-4 py-3 text-xs font-medium text-ink-secondary">
                      Guardian name
                    </th>
                    <td className="px-4 py-3 text-ink">{user.guardianName || '—'}</td>
                    <th className="bg-ground/40 px-4 py-3 text-xs font-medium text-ink-secondary">
                      Guardian contact
                    </th>
                    <td className="px-4 py-3 text-ink tabular">{user.guardianPhone || '—'}</td>
                  </tr>
                  <tr>
                    <th className="bg-ground/40 px-4 py-3 text-xs font-medium text-ink-secondary">
                      Gender
                    </th>
                    <td className="px-4 py-3 text-ink capitalize">{user.gender || '—'}</td>
                    <th className="bg-ground/40 px-4 py-3 text-xs font-medium text-ink-secondary">
                      Date of birth
                    </th>
                    <td className="px-4 py-3 text-ink tabular">{user.dateOfBirth || '—'}</td>
                  </tr>
                </>
              ) : (
                <tr>
                  <th className="bg-ground/40 px-4 py-3 text-xs font-medium text-ink-secondary">
                    Phone
                  </th>
                  <td className="px-4 py-3 text-ink tabular">{user.phone || '—'}</td>
                  <th className="bg-ground/40 px-4 py-3 text-xs font-medium text-ink-secondary">
                    Specialization
                  </th>
                  <td className="px-4 py-3 text-ink">{user.specialization || '—'}</td>
                </tr>
              )}

              <tr>
                <th className="bg-ground/40 px-4 py-3 text-xs font-medium text-ink-secondary">
                  School & Code
                </th>
                <td className="px-4 py-3 text-ink">
                  {schoolInfo ? `${schoolInfo.name} (${schoolInfo.code})` : '—'}
                </td>
                <th className="bg-ground/40 px-4 py-3 text-xs font-medium text-ink-secondary">
                  Session & Bell Hours
                </th>
                <td className="px-4 py-3 text-ink tabular">
                  {schoolInfo
                    ? `${schoolInfo.academicSession} · ${schoolInfo.workStartTime}–${schoolInfo.workEndTime}`
                    : '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Student Class Teacher Table */}
      {isStudent && user.assignedClass && (
        <div className="rounded-xl border border-line bg-surface overflow-hidden">
          <div className="border-b border-line bg-ground px-4 py-3">
            <h2 className="font-display text-sm font-semibold text-ink">
              Class Teacher Information
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-ground/60 text-xs font-medium text-ink-secondary">
                  <th className="px-4 py-2.5">Class Teacher</th>
                  <th className="px-4 py-2.5">Employee ID</th>
                  <th className="px-4 py-2.5">Specialization</th>
                  <th className="px-4 py-2.5">Email</th>
                  <th className="px-4 py-2.5">Phone</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="px-4 py-3 font-medium text-ink">
                    {user.assignedClass.classTeacher?.fullName || 'Unassigned'}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-secondary tabular">
                    {user.assignedClass.classTeacher?.employeeCode || '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-secondary">
                    {user.assignedClass.classTeacher?.specialization || '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-secondary">
                    {user.assignedClass.classTeacher?.email || '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-secondary tabular">
                    {user.assignedClass.classTeacher?.phone || '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Teacher Role-Specific Tables: Assigned Class Teacher + Teaching Subjects + Weekly Schedule */}
      {isTeacher && (
        <>
          <div className="rounded-xl border border-line bg-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-line bg-ground px-4 py-3">
              <h2 className="font-display text-sm font-semibold text-ink">
                Academic Assignment & Teaching Load
              </h2>
              <span className="text-xs font-medium text-ink-secondary tabular">
                {user.teachingStats?.weeklyPeriodsCount || 0} periods ({user.teachingStats?.weeklyHours || 0} hrs / wk)
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-ground/60 text-xs font-medium text-ink-secondary">
                    <th className="px-4 py-2.5">Class Teacher Ownership</th>
                    <th className="px-4 py-2.5">Enrolled Students</th>
                    <th className="px-4 py-2.5">Qualified Subjects</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-4 py-3 font-medium text-ink">
                      {user.assignedClass
                        ? `${user.assignedClass.name}-${user.assignedClass.section} (Room ${user.assignedClass.roomNumber || '—'})`
                        : 'Subject Teacher only (no homeroom)'}
                    </td>
                    <td className="px-4 py-3 text-xs tabular text-ink">
                      {user.assignedClass ? user.assignedClass.studentCount ?? 0 : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {subjectsList.length > 0 ? (
                          subjectsList.map((sub) => {
                            const palette = SUBJECT_PALETTE[sub.colorToken] || SUBJECT_PALETTE.cobalt;
                            return (
                              <span
                                key={sub._id}
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium',
                                  palette.bg,
                                  palette.border,
                                  palette.text
                                )}
                              >
                                <span className={cn('h-1.5 w-1.5 rounded-full', palette.dot)} />
                                {sub.name} ({sub.code})
                              </span>
                            );
                          })
                        ) : (
                          <span className="text-xs text-ink-muted">None assigned</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {user.assignedClass ? (
                        <Button asChild size="sm" variant="secondary">
                          <Link to="/attendance">Open attendance</Link>
                        </Button>
                      ) : (
                        <Button asChild size="sm" variant="ghost">
                          <Link to="/my-schedule">My schedule</Link>
                        </Button>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-line bg-ground px-4 py-3">
              <h2 className="font-display text-sm font-semibold text-ink">
                Weekly Teaching Schedule Table
              </h2>
              <Button asChild size="sm" variant="ghost">
                <Link to="/my-schedule">
                  <CalendarRange className="h-3.5 w-3.5" />
                  Grid view
                </Link>
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-ground/60 font-medium text-ink-secondary">
                    <th className="px-4 py-2.5">Day</th>
                    <th className="px-4 py-2.5">Time</th>
                    <th className="px-4 py-2.5">Class</th>
                    <th className="px-4 py-2.5">Subject</th>
                    <th className="px-4 py-2.5">Room</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {weeklySlots.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-ink-muted">
                        No weekly classes scheduled yet.
                      </td>
                    </tr>
                  ) : (
                    weeklySlots.map((slot) => (
                      <tr key={slot._id} className="hover:bg-ground/50">
                        <td className="px-4 py-2.5 font-medium text-ink">
                          {DAY_NAMES_FULL[slot.dayOfWeek]}
                        </td>
                        <td className="px-4 py-2.5 text-ink-secondary tabular">
                          {slot.startTime}–{slot.endTime}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-ink">
                          {slot.classId?.name}-{slot.classId?.section}
                        </td>
                        <td className="px-4 py-2.5 text-ink">
                          {slot.subjectId?.name} ({slot.subjectId?.code})
                        </td>
                        <td className="px-4 py-2.5 text-ink-secondary tabular">
                          {slot.room || slot.classId?.roomNumber || '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Admin School Authority Summary Table */}
      {isAdmin && schoolInfo && (
        <div className="rounded-xl border border-line bg-surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-line bg-ground px-4 py-3">
            <h2 className="font-display text-sm font-semibold text-ink">
              Active Managed Institution Overview
            </h2>
            <Button asChild size="sm" variant="ghost">
              <Link to="/settings">Edit school settings</Link>
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-ground/60 font-medium text-ink-secondary">
                  <th className="px-4 py-2.5">School</th>
                  <th className="px-4 py-2.5">Board</th>
                  <th className="px-4 py-2.5">Classes</th>
                  <th className="px-4 py-2.5">Teachers</th>
                  <th className="px-4 py-2.5">Students</th>
                  <th className="px-4 py-2.5">Period Length</th>
                  <th className="px-4 py-2.5">Lunch Break</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="px-4 py-3 font-medium text-ink">{schoolInfo.name}</td>
                  <td className="px-4 py-3 text-ink-secondary">{schoolInfo.board}</td>
                  <td className="px-4 py-3 font-medium tabular">{schoolInfo.classCount ?? '—'}</td>
                  <td className="px-4 py-3 font-medium tabular">{schoolInfo.teacherCount ?? '—'}</td>
                  <td className="px-4 py-3 font-medium tabular">{schoolInfo.studentCount ?? '—'}</td>
                  <td className="px-4 py-3 tabular">{schoolInfo.defaultSlotMinutes} mins</td>
                  <td className="px-4 py-3 tabular">
                    {schoolInfo.breakEnabled
                      ? `${schoolInfo.breakLabel || 'Lunch Break'} (${schoolInfo.breakStartTime}–${schoolInfo.breakEndTime})`
                      : 'Off'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit Contact Details Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent
          title="Edit contact details"
          description="Update your reachable phone or personal profile information."
        >
          <form onSubmit={handleSaveProfile} className="space-y-4">
            {isStudent ? (
              <>
                <div>
                  <Label htmlFor="prof-gphone">Guardian phone</Label>
                  <Input
                    id="prof-gphone"
                    value={guardianPhone}
                    onChange={(e) => setGuardianPhone(e.target.value)}
                    placeholder="+91 98000 00000"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <Label htmlFor="prof-dob">Date of birth</Label>
                    <Input
                      id="prof-dob"
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Gender</Label>
                    <Select
                      value={gender || 'unspecified'}
                      onValueChange={(v) =>
                        setGender(v === 'unspecified' ? '' : (v as 'male' | 'female' | 'other'))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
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
              </>
            ) : (
              <>
                <div>
                  <Label htmlFor="prof-phone">Phone</Label>
                  <Input
                    id="prof-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98000 00000"
                  />
                </div>
                <div>
                  <Label htmlFor="prof-spec">Specialization</Label>
                  <Input
                    id="prof-spec"
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    placeholder="e.g. Mathematics"
                  />
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : 'Save changes'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Change Password Dialog */}
      <Dialog open={passOpen} onOpenChange={setPassOpen}>
        <DialogContent
          title="Change password"
          description="Verify your current password and choose a new password (minimum 6 characters)."
        >
          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div>
              <Label htmlFor="cur-pass">Current password</Label>
              <PasswordInput
                id="cur-pass"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="next-pass">New password</Label>
              <PasswordInput
                id="next-pass"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setPassOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                Update password
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
