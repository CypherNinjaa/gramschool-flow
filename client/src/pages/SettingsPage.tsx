import React, { useEffect, useState } from 'react';
import { Building2, Coffee, Plus, Save } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, ApiError } from '@/lib/api';
import { DAY_NAMES_SHORT, cn } from '@/lib/utils';
import type { School } from '@/types/domain';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Input';
import { Switch } from '@/components/ui/Switch';
import { Dialog, DialogContent } from '@/components/ui/Dialog';

export const SettingsPage: React.FC = () => {
  const { activeSchool, refreshSchools, setActiveSchoolId } = useAuth();

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [board, setBoard] = useState('');
  const [academicSession, setAcademicSession] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [workStartTime, setWorkStartTime] = useState('08:00');
  const [workEndTime, setWorkEndTime] = useState('15:00');
  const [defaultSlotMinutes, setDefaultSlotMinutes] = useState(60);
  const [breakEnabled, setBreakEnabled] = useState(false);
  const [breakLabel, setBreakLabel] = useState('Lunch Break');
  const [breakStartTime, setBreakStartTime] = useState('12:00');
  const [breakEndTime, setBreakEndTime] = useState('12:30');
  const [activeDays, setActiveDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [saving, setSaving] = useState(false);

  // Create new school dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newBoard, setNewBoard] = useState('CBSE');
  const [newAddress, setNewAddress] = useState('');

  useEffect(() => {
    if (!activeSchool) return;
    setName(activeSchool.name);
    setCode(activeSchool.code);
    setBoard(activeSchool.board || '');
    setAcademicSession(activeSchool.academicSession || '2026-27');
    setAddress(activeSchool.address || '');
    setPhone(activeSchool.phone || '');
    setEmail(activeSchool.email || '');
    setWorkStartTime(activeSchool.workStartTime || '08:00');
    setWorkEndTime(activeSchool.workEndTime || '15:00');
    setDefaultSlotMinutes(activeSchool.defaultSlotMinutes || 60);
    setBreakEnabled(Boolean(activeSchool.breakEnabled));
    setBreakLabel(activeSchool.breakLabel || 'Lunch Break');
    setBreakStartTime(activeSchool.breakStartTime || '12:00');
    setBreakEndTime(activeSchool.breakEndTime || '12:30');
    setActiveDays(activeSchool.activeDays?.length ? activeSchool.activeDays : [0, 1, 2, 3, 4, 5, 6]);
  }, [activeSchool]);

  const toggleDay = (idx: number) => {
    setActiveDays((prev) =>
      prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx].sort((a, b) => a - b)
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSchool) return;
    setSaving(true);
    try {
      await apiRequest(`/api/schools/${activeSchool._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: name.trim(),
          code: code.trim().toUpperCase(),
          board: board.trim(),
          academicSession: academicSession.trim(),
          address: address.trim(),
          phone: phone.trim(),
          email: email.trim(),
          workStartTime,
          workEndTime,
          defaultSlotMinutes: Number(defaultSlotMinutes) || 60,
          breakEnabled,
          breakLabel: breakLabel.trim() || 'Lunch Break',
          breakStartTime,
          breakEndTime,
          activeDays: activeDays.length ? activeDays : [0, 1, 2, 3, 4, 5, 6],
        }),
      });
      await refreshSchools();
      toast.success('School settings saved');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to save school settings');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { school } = await apiRequest<{ school: School }>('/api/schools', {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          code: newCode.trim().toUpperCase(),
          board: newBoard.trim(),
          address: newAddress.trim(),
          academicSession: '2026-27',
        }),
      });
      await refreshSchools();
      setActiveSchoolId(school._id);
      setCreateOpen(false);
      setNewName('');
      setNewCode('');
      setNewAddress('');
      toast.success(`Created school ${school.name}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to create school');
    }
  };

  if (!activeSchool) return null;

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">School Settings</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Manage institution identity, academic session, and default timetable grid hours.
          </p>
        </div>
        <Button variant="secondary" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New school
        </Button>
      </div>

      <form onSubmit={handleSave} className="rounded-xl border border-line bg-surface p-6 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="sch-name">School name</Label>
            <Input id="sch-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="sch-code">School code</Label>
            <Input
              id="sch-code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              required
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="sch-board">Board / Affiliation</Label>
            <Input id="sch-board" value={board} onChange={(e) => setBoard(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="sch-session">Academic session</Label>
            <Input
              id="sch-session"
              value={academicSession}
              onChange={(e) => setAcademicSession(e.target.value)}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="sch-addr">Address</Label>
          <Input id="sch-addr" value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="sch-phone">Office phone</Label>
            <Input id="sch-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="sch-email">Office email</Label>
            <Input id="sch-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        </div>

        <div className="border-t border-line pt-5">
          <h2 className="font-display text-base font-semibold text-ink">Timetable Canvas Defaults</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Controls the default time axis on the Visual Schedule Canvas.
          </p>

          <div className="mt-4 grid sm:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="sch-start">Day start time</Label>
              <Input
                id="sch-start"
                type="time"
                value={workStartTime}
                onChange={(e) => setWorkStartTime(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="sch-end">Day end time</Label>
              <Input
                id="sch-end"
                type="time"
                value={workEndTime}
                onChange={(e) => setWorkEndTime(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="sch-slot">Slot duration (mins)</Label>
              <Input
                id="sch-slot"
                type="number"
                min={15}
                max={180}
                step={5}
                value={defaultSlotMinutes}
                onChange={(e) => setDefaultSlotMinutes(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-line bg-ground p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Coffee className="h-4 w-4 text-warn" />
                <div>
                  <p className="text-xs font-semibold text-ink">Lunch / Recess Break</p>
                  <p className="text-[11px] text-ink-muted">
                    Reserves a non-teaching break band on the timetable grid.
                  </p>
                </div>
              </div>
              <Switch
                checked={breakEnabled}
                onCheckedChange={setBreakEnabled}
                aria-label="Enable lunch break"
              />
            </div>

            {breakEnabled && (
              <div className="grid sm:grid-cols-3 gap-3 pt-1">
                <div>
                  <Label htmlFor="sch-brk-label">Break label</Label>
                  <Input
                    id="sch-brk-label"
                    value={breakLabel}
                    onChange={(e) => setBreakLabel(e.target.value)}
                    placeholder="Lunch Break"
                  />
                </div>
                <div>
                  <Label htmlFor="sch-brk-start">Break start</Label>
                  <Input
                    id="sch-brk-start"
                    type="time"
                    value={breakStartTime}
                    onChange={(e) => setBreakStartTime(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="sch-brk-end">Break end</Label>
                  <Input
                    id="sch-brk-end"
                    type="time"
                    value={breakEndTime}
                    onChange={(e) => setBreakEndTime(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="mt-4">
            <Label>Active schedule days</Label>
            <div className="flex flex-wrap gap-1.5">
              {DAY_NAMES_SHORT.map((day, idx) => {
                const on = activeDays.includes(idx);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(idx)}
                    className={cn(
                      'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                      on
                        ? 'border-cobalt bg-cobalt text-white'
                        : 'border-line bg-ground text-ink-secondary hover:bg-subtle'
                    )}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save school settings'}
          </Button>
        </div>
      </form>

      {/* Create New School Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent
          title="Create new school"
          description="Add another school campus under your Admin workspace."
        >
          <form onSubmit={handleCreateSchool} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <Label htmlFor="ns-name">School name</Label>
                <Input
                  id="ns-name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Green Valley High"
                  required
                />
              </div>
              <div>
                <Label htmlFor="ns-code">Unique code</Label>
                <Input
                  id="ns-code"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  placeholder="GVH-2026"
                  required
                />
              </div>
            </div>
            <div>
              <Label htmlFor="ns-board">Board</Label>
              <Input id="ns-board" value={newBoard} onChange={(e) => setNewBoard(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="ns-addr">Address</Label>
              <Input
                id="ns-addr"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="City, State"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">
                <Building2 className="h-4 w-4" />
                Create school
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
