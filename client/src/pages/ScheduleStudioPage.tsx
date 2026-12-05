import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Download,
  FileSpreadsheet,
  FileText,
  GripVertical,
  Plus,
  Search,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, ApiError, downloadAuthenticatedCsv } from '@/lib/api';
import { Flip, triggerConflictShake, useGSAP } from '@/lib/gsapSetup';
import { exportSchedulePdf } from '@/lib/exportUtils';
import {
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  SUBJECT_PALETTE,
  addDays,
  cn,
  formatLocalDate,
  formatShortCalendarDate,
  formatWeekRange,
  generateTimeRows,
  getMondayOfWeek,
  intervalsOverlap,
  parseTimeToMinutes,
} from '@/lib/utils';
import type { ClassRoom, ScheduleSlot, Subject, TeacherRecord } from '@/types/domain';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/Popover';

type DragPayload =
  | { kind: 'teacher'; teacher: TeacherRecord; subjectId: string }
  | { kind: 'slot'; slot: ScheduleSlot };

interface CellCoords {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  startMin: number;
  endMin: number;
}

const DraggableTeacherCard: React.FC<{
  teacher: TeacherRecord;
  defaultSubjectId: string;
  spotlighted: boolean;
  onSpotlight: () => void;
}> = ({ teacher, defaultSubjectId, spotlighted, onSpotlight }) => {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `teacher-${teacher._id}`,
    data: {
      kind: 'teacher',
      teacher,
      subjectId: defaultSubjectId,
    } satisfies DragPayload,
  });

  return (
    <div
      ref={setNodeRef}
      onClick={onSpotlight}
      className={cn(
        'group flex items-start gap-2 rounded-lg border p-2.5 transition-colors cursor-pointer select-none',
        isDragging && 'opacity-40',
        spotlighted
          ? 'border-cobalt bg-cobalt-soft/60'
          : 'border-line bg-surface hover:border-[#CBD5E1]'
      )}
    >
      <button
        type="button"
        {...listeners}
        {...attributes}
        aria-label={`Drag ${teacher.fullName}`}
        className="mt-0.5 cursor-grab active:cursor-grabbing rounded p-0.5 text-ink-muted hover:text-ink"
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1.5">
          <p className="text-xs font-semibold text-ink truncate">{teacher.fullName}</p>
          <span className="text-[10px] font-medium text-ink-muted tabular shrink-0">
            {teacher.weeklyHours}h
          </span>
        </div>
        <p className="text-[11px] text-ink-muted truncate">
          {teacher.subjectIds.map((s) => s.name).join(', ') || teacher.specialization || teacher.employeeCode}
        </p>
        {teacher.assignedClass && (
          <p className="mt-1 text-[10px] font-medium text-cobalt">
            Class Teacher: {teacher.assignedClass.name}-{teacher.assignedClass.section}
          </p>
        )}
      </div>
    </div>
  );
};

const DraggableSlotCard: React.FC<{
  slot: ScheduleSlot;
  onClick: () => void;
  showClassLabel?: boolean;
  draggableEnabled?: boolean;
}> = ({ slot, onClick, showClassLabel = false, draggableEnabled = true }) => {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `slot-${slot._id}`,
    disabled: !draggableEnabled,
    data: { kind: 'slot', slot } satisfies DragPayload,
  });

  const palette = SUBJECT_PALETTE[slot.subjectId?.colorToken] || SUBJECT_PALETTE.cobalt;

  return (
    <div
      ref={setNodeRef}
      data-flip-slot={slot._id}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={cn(
        'group relative rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer select-none',
        palette.bg,
        palette.border,
        isDragging && 'opacity-35'
      )}
    >
      <div className="flex items-start justify-between gap-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className={cn('h-2 w-2 rounded-full shrink-0', palette.dot)} />
          <p className={cn('text-[11px] font-semibold leading-tight truncate', palette.text)}>
            {slot.subjectId?.name}
          </p>
        </div>
        {draggableEnabled && (
          <button
            type="button"
            {...listeners}
            {...attributes}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Move ${slot.subjectId?.name}`}
            className="cursor-grab active:cursor-grabbing rounded p-0.5 opacity-60 group-hover:opacity-100 text-ink-secondary shrink-0"
          >
            <GripVertical className="h-3 w-3" />
          </button>
        )}
      </div>
      <p className="mt-1 text-[11px] font-medium text-ink truncate leading-tight">
        {showClassLabel
          ? `${slot.classId?.name}-${slot.classId?.section}`
          : slot.teacherId?.fullName}
      </p>
      <p className="mt-0.5 text-[10px] text-ink-secondary tabular">
        {slot.startTime}–{slot.endTime}
      </p>
    </div>
  );
};

const TimetableDropCell: React.FC<{
  cellId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  startMin: number;
  endMin: number;
  slot?: ScheduleSlot;
  busyConflict?: ScheduleSlot;
  isDraggingActive: boolean;
  isOccupiedConflict: boolean;
  onCellClick: () => void;
  onSlotClick: (slot: ScheduleSlot) => void;
  registerCellRef: (cellId: string, el: HTMLDivElement | null) => void;
}> = ({
  cellId,
  dayOfWeek,
  startTime,
  endTime,
  startMin,
  endMin,
  slot,
  busyConflict,
  isDraggingActive,
  isOccupiedConflict,
  onCellClick,
  onSlotClick,
  registerCellRef,
}) => {
  const { setNodeRef, isOver } = useDroppable({
    id: cellId,
    data: { dayOfWeek, startTime, endTime, startMin, endMin } satisfies CellCoords,
  });

  const combinedRef = (node: HTMLDivElement | null) => {
    setNodeRef(node);
    registerCellRef(cellId, node);
  };

  const hasConflict = Boolean(busyConflict) || isOccupiedConflict;

  return (
    <div
      ref={combinedRef}
      onClick={onCellClick}
      className={cn(
        'relative min-h-[82px] p-1.5 transition-colors cursor-pointer',
        !slot && !busyConflict && 'hover:bg-cobalt-soft/35',
        isDraggingActive && !hasConflict && !slot && 'slot-drop-ready',
        isOver && !hasConflict && 'slot-drop-hover',
        busyConflict && 'conflict-hatch',
        isOver && hasConflict && 'ring-2 ring-inset ring-err bg-err-soft'
      )}
    >
      {slot ? (
        <div className="space-y-1">
          <DraggableSlotCard slot={slot} onClick={() => onSlotClick(slot)} />
          {busyConflict && (
            <div className="flex items-center gap-1 rounded-md border border-err-border bg-err-soft px-1.5 py-0.5 text-[10px] font-semibold text-err">
              <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
              <span className="truncate">
                Busy: {busyConflict.classId?.name}-{busyConflict.classId?.section}
              </span>
            </div>
          )}
        </div>
      ) : busyConflict ? (
        <div className="flex h-full min-h-[68px] flex-col justify-center rounded-lg border border-err-border/90 bg-err-soft/90 px-2 py-1.5">
          <div className="flex items-center gap-1 text-[10px] font-semibold text-err">
            <AlertTriangle className="h-3 w-3 shrink-0" />
            <span>Teacher busy</span>
          </div>
          <p className="mt-0.5 text-[11px] font-medium text-[#881337] truncate">
            {busyConflict.classId?.name}-{busyConflict.classId?.section}
          </p>
          <p className="text-[10px] text-[#9F1239] truncate tabular">
            {busyConflict.subjectId?.name} ({busyConflict.startTime}–{busyConflict.endTime})
          </p>
        </div>
      ) : (
        <div className="flex h-full min-h-[68px] items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
          <span className="inline-flex items-center gap-1 rounded-md border border-dashed border-cobalt/40 bg-surface px-2 py-1 text-[11px] font-medium text-cobalt">
            <Plus className="h-3 w-3" />
            Assign
          </span>
        </div>
      )}
    </div>
  );
};

export const ScheduleStudioPage: React.FC = () => {
  const { activeSchool, refreshSchools } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [allSlots, setAllSlots] = useState<ScheduleSlot[]>([]);
  const [loading, setLoading] = useState(true);

  const [mode, setMode] = useState<'class' | 'teacher'>('class');
  const [selectedClassId, setSelectedClassId] = useState<string>(searchParams.get('classId') || '');
  const [selectedTeacherMatrixId, setSelectedTeacherMatrixId] = useState<string>('');
  const [activeSubjectChipId, setActiveSubjectChipId] = useState<string>('auto');
  const [teacherSearch, setTeacherSearch] = useState('');
  const [spotlightTeacherId, setSpotlightTeacherId] = useState<string | null>(null);

  // Calendar week navigation (always shows real dates under Mon–Sun)
  const [weekMonday, setWeekMonday] = useState<Date>(() => getMondayOfWeek(new Date()));

  // Drag state
  const [activeDrag, setActiveDrag] = useState<DragPayload | null>(null);
  const gridContainerRef = useRef<HTMLDivElement | null>(null);
  const cellRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const pendingFlipStateRef = useRef<Flip.FlipState | null>(null);

  // Assign / Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<ScheduleSlot | null>(null);
  const [formDay, setFormDay] = useState<number>(0);
  const [formStartTime, setFormStartTime] = useState('09:00');
  const [formEndTime, setFormEndTime] = useState('10:00');
  const [formTeacherId, setFormTeacherId] = useState('');
  const [formSubjectId, setFormSubjectId] = useState('');
  const [formRoom, setFormRoom] = useState('');
  const [savingSlot, setSavingSlot] = useState(false);

  // Auto-generate schedule state
  const [autoOpen, setAutoOpen] = useState(false);
  const [autoScope, setAutoScope] = useState<'class' | 'school'>('class');
  const [autoMode, setAutoMode] = useState<'fill-empty' | 'replace'>('fill-empty');
  const [autoDayPreset, setAutoDayPreset] = useState<'mon-fri' | 'mon-sat' | 'mon-sun'>('mon-sat');
  const [autoStrictMatch, setAutoStrictMatch] = useState(true);
  const [autoStartTime, setAutoStartTime] = useState('08:00');
  const [autoEndTime, setAutoEndTime] = useState('15:00');
  const [autoSlotMinutes, setAutoSlotMinutes] = useState(60);
  const [autoBreakEnabled, setAutoBreakEnabled] = useState(false);
  const [autoBreakLabel, setAutoBreakLabel] = useState('Lunch Break');
  const [autoBreakStartTime, setAutoBreakStartTime] = useState('12:00');
  const [autoBreakEndTime, setAutoBreakEndTime] = useState('12:30');
  const [autoSaveTimings, setAutoSaveTimings] = useState(true);
  const [autoGenerating, setAutoGenerating] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    })
  );

  const registerCellRef = useCallback((id: string, el: HTMLDivElement | null) => {
    cellRefs.current[id] = el;
  }, []);

  const loadStudioData = useCallback(async () => {
    if (!activeSchool) return;
    setLoading(true);
    try {
      const [clsRes, tchRes, subRes, availRes] = await Promise.all([
        apiRequest<{ classes: ClassRoom[] }>(`/api/classes?schoolId=${activeSchool._id}`),
        apiRequest<{ teachers: TeacherRecord[] }>(`/api/teachers?schoolId=${activeSchool._id}`),
        apiRequest<{ subjects: Subject[] }>(`/api/subjects?schoolId=${activeSchool._id}`),
        apiRequest<{ slots: ScheduleSlot[] }>(
          `/api/schedules/availability?schoolId=${activeSchool._id}`
        ),
      ]);
      setClasses(clsRes.classes);
      setTeachers(tchRes.teachers);
      setSubjects(subRes.subjects);
      setAllSlots(availRes.slots);

      const paramClass = searchParams.get('classId');
      const validClass =
        clsRes.classes.find((c) => c._id === paramClass)?._id ||
        clsRes.classes.find((c) => c._id === selectedClassId)?._id ||
        clsRes.classes[0]?._id ||
        '';
      setSelectedClassId(validClass);

      const activeTch = tchRes.teachers.filter((t) => t.status === 'active');
      if (!selectedTeacherMatrixId && activeTch[0]) {
        setSelectedTeacherMatrixId(activeTch[0]._id);
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load schedule canvas');
    } finally {
      setLoading(false);
    }
  }, [activeSchool, searchParams, selectedClassId, selectedTeacherMatrixId]);

  useEffect(() => {
    loadStudioData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSchool?._id]);

  // Execute GSAP Flip smoothly whenever slots re-render after a move/drop
  useGSAP(
    () => {
      if (!pendingFlipStateRef.current) return;
      const state = pendingFlipStateRef.current;
      pendingFlipStateRef.current = null;
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) return;
      Flip.from(state, {
        duration: 0.32,
        ease: 'power3.out',
        scale: false,
      });
    },
    { dependencies: [allSlots, selectedClassId], scope: gridContainerRef }
  );

  const schoolBreakConfig = useMemo(
    () => ({
      enabled: Boolean(activeSchool?.breakEnabled),
      label: activeSchool?.breakLabel || 'Lunch Break',
      startTime: activeSchool?.breakStartTime || '12:00',
      endTime: activeSchool?.breakEndTime || '12:30',
    }),
    [activeSchool]
  );

  const timeRows = useMemo(
    () =>
      generateTimeRows(
        activeSchool?.workStartTime || '08:00',
        activeSchool?.workEndTime || '15:00',
        activeSchool?.defaultSlotMinutes || 60,
        schoolBreakConfig
      ),
    [activeSchool, schoolBreakConfig]
  );

  const autoPreviewValidation = useMemo(() => {
    const startMin = parseTimeToMinutes(autoStartTime);
    const endMin = parseTimeToMinutes(autoEndTime);
    if (endMin <= startMin) {
      return { error: 'End time must be after start time.', rows: [] };
    }
    if (autoSlotMinutes < 15 || autoSlotMinutes > 180) {
      return { error: 'Period duration must be between 15 and 180 minutes.', rows: [] };
    }
    if (autoBreakEnabled) {
      const bStart = parseTimeToMinutes(autoBreakStartTime);
      const bEnd = parseTimeToMinutes(autoBreakEndTime);
      if (bEnd <= bStart) {
        return { error: 'Break end time must be after break start time.', rows: [] };
      }
      if (bStart <= startMin || bEnd >= endMin) {
        return { error: 'Lunch break must fall strictly inside class start and end hours.', rows: [] };
      }
    }
    const rows = generateTimeRows(autoStartTime, autoEndTime, autoSlotMinutes, {
      enabled: autoBreakEnabled,
      label: autoBreakLabel,
      startTime: autoBreakStartTime,
      endTime: autoBreakEndTime,
    });
    const teachingCount = rows.filter((r) => !r.isBreak).length;
    if (teachingCount === 0) {
      return { error: 'Selected hours and duration leave zero complete teaching periods.', rows };
    }
    return { error: null, rows };
  }, [
    autoStartTime,
    autoEndTime,
    autoSlotMinutes,
    autoBreakEnabled,
    autoBreakLabel,
    autoBreakStartTime,
    autoBreakEndTime,
  ]);

  const weekDates = useMemo(
    () => DAY_NAMES_SHORT.map((_, i) => addDays(weekMonday, i)),
    [weekMonday]
  );
  const todayStr = formatLocalDate(new Date());

  const activeTeachers = useMemo(
    () => teachers.filter((t) => t.status === 'active'),
    [teachers]
  );

  const selectedClass = useMemo(
    () => classes.find((c) => c._id === selectedClassId) || null,
    [classes, selectedClassId]
  );

  const classSlots = useMemo(
    () => allSlots.filter((s) => s.classId?._id === selectedClassId),
    [allSlots, selectedClassId]
  );

  const teacherMatrixSlots = useMemo(
    () => allSlots.filter((s) => s.teacherId?._id === selectedTeacherMatrixId),
    [allSlots, selectedTeacherMatrixId]
  );

  // Determine which teacher's cross-class conflicts should be highlighted live on the grid
  const radarTeacherId = useMemo(() => {
    if (activeDrag?.kind === 'teacher') return activeDrag.teacher._id;
    if (activeDrag?.kind === 'slot') return activeDrag.slot.teacherId._id;
    return spotlightTeacherId;
  }, [activeDrag, spotlightTeacherId]);

  const movingSlotId = activeDrag?.kind === 'slot' ? activeDrag.slot._id : null;

  const findTeacherCrossClassConflict = useCallback(
    (teacherId: string, dayOfWeek: number, startMin: number, endMin: number, excludeId?: string | null) => {
      return allSlots.find(
        (s) =>
          s._id !== excludeId &&
          s.teacherId?._id === teacherId &&
          s.classId?._id !== selectedClassId &&
          s.dayOfWeek === dayOfWeek &&
          intervalsOverlap(s.startMin, s.endMin, startMin, endMin)
      );
    },
    [allSlots, selectedClassId]
  );

  const findClassSlotConflict = useCallback(
    (dayOfWeek: number, startMin: number, endMin: number, excludeId?: string | null) => {
      return classSlots.find(
        (s) =>
          s._id !== excludeId &&
          s.dayOfWeek === dayOfWeek &&
          intervalsOverlap(s.startMin, s.endMin, startMin, endMin)
      );
    },
    [classSlots]
  );

  // Open Assign/Edit modal
  const openCreateModal = (dayOfWeek: number, startTime: string, endTime: string) => {
    setEditingSlot(null);
    setFormDay(dayOfWeek);
    setFormStartTime(startTime);
    setFormEndTime(endTime);
    setFormTeacherId(spotlightTeacherId || activeTeachers[0]?._id || '');
    const defaultSub =
      activeSubjectChipId !== 'auto' ? activeSubjectChipId : subjects[0]?._id || '';
    setFormSubjectId(defaultSub);
    setFormRoom(selectedClass?.roomNumber || '');
    setModalOpen(true);
  };

  const openEditModal = (slot: ScheduleSlot) => {
    setEditingSlot(slot);
    setFormDay(slot.dayOfWeek);
    setFormStartTime(slot.startTime);
    setFormEndTime(slot.endTime);
    setFormTeacherId(slot.teacherId._id);
    setFormSubjectId(slot.subjectId._id);
    setFormRoom(slot.room || selectedClass?.roomNumber || '');
    setModalOpen(true);
  };

  // Drag handlers
  const handleDragStart = (event: DragStartEvent) => {
    const payload = event.active.data.current as DragPayload | undefined;
    if (payload) {
      setActiveDrag(payload);
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const payload = activeDrag;
    setActiveDrag(null);
    if (!payload || !event.over || !activeSchool || !selectedClassId) return;

    const target = event.over.data.current as CellCoords | undefined;
    if (!target) return;
    const cellId = String(event.over.id);

    const teacherId =
      payload.kind === 'teacher' ? payload.teacher._id : payload.slot.teacherId._id;
    const excludeId = payload.kind === 'slot' ? payload.slot._id : null;

    // 1. Check cross-class teacher conflict
    const crossConflict = findTeacherCrossClassConflict(
      teacherId,
      target.dayOfWeek,
      target.startMin,
      target.endMin,
      excludeId
    );
    if (crossConflict) {
      triggerConflictShake(cellRefs.current[cellId]);
      toast.error(
        `Conflict blocked: ${crossConflict.teacherId.fullName} is already teaching ${crossConflict.classId.name}-${crossConflict.classId.section} (${crossConflict.subjectId.name}) on ${DAY_NAMES_FULL[target.dayOfWeek]} ${crossConflict.startTime}–${crossConflict.endTime}.`
      );
      return;
    }

    // 2. Check intra-class slot overlap
    const classConflict = findClassSlotConflict(
      target.dayOfWeek,
      target.startMin,
      target.endMin,
      excludeId
    );
    if (classConflict) {
      triggerConflictShake(cellRefs.current[cellId]);
      toast.error(
        `Slot occupied: ${selectedClass?.name}-${selectedClass?.section} already has ${classConflict.subjectId.name} with ${classConflict.teacherId.fullName} at ${classConflict.startTime}–${classConflict.endTime}.`
      );
      return;
    }

    // Capture GSAP Flip state right before updating DOM
    if (gridContainerRef.current) {
      pendingFlipStateRef.current = Flip.getState(
        gridContainerRef.current.querySelectorAll('[data-flip-slot]')
      );
    }

    try {
      if (payload.kind === 'teacher') {
        const chosenSubjectId =
          activeSubjectChipId !== 'auto'
            ? activeSubjectChipId
            : payload.subjectId || subjects[0]?._id;
        if (!chosenSubjectId) {
          toast.error('Add at least one subject before scheduling.');
          return;
        }
        const { slot } = await apiRequest<{ slot: ScheduleSlot }>('/api/schedules', {
          method: 'POST',
          body: JSON.stringify({
            schoolId: activeSchool._id,
            classId: selectedClassId,
            teacherId: payload.teacher._id,
            subjectId: chosenSubjectId,
            dayOfWeek: target.dayOfWeek,
            startTime: target.startTime,
            endTime: target.endTime,
            room: selectedClass?.roomNumber || '',
          }),
        });
        setAllSlots((prev) => [...prev, slot]);
        toast.success(
          `Assigned ${slot.teacherId.fullName} (${slot.subjectId.name}) on ${DAY_NAMES_SHORT[slot.dayOfWeek]} ${slot.startTime}–${slot.endTime}`
        );
      } else {
        // Move existing slot
        if (
          payload.slot.dayOfWeek === target.dayOfWeek &&
          payload.slot.startTime === target.startTime &&
          payload.slot.endTime === target.endTime
        ) {
          pendingFlipStateRef.current = null;
          return;
        }
        const { slot } = await apiRequest<{ slot: ScheduleSlot }>(
          `/api/schedules/${payload.slot._id}/move`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              dayOfWeek: target.dayOfWeek,
              startTime: target.startTime,
              endTime: target.endTime,
            }),
          }
        );
        setAllSlots((prev) => prev.map((item) => (item._id === slot._id ? slot : item)));
        toast.success(
          `Moved ${slot.subjectId.name} to ${DAY_NAMES_SHORT[slot.dayOfWeek]} ${slot.startTime}–${slot.endTime}`
        );
      }
    } catch (err) {
      pendingFlipStateRef.current = null;
      triggerConflictShake(cellRefs.current[cellId]);
      toast.error(err instanceof ApiError ? err.message : 'Unable to save schedule slot');
    }
  };

  // Save modal form
  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSchool || !selectedClassId) return;
    setSavingSlot(true);
    try {
      if (gridContainerRef.current) {
        pendingFlipStateRef.current = Flip.getState(
          gridContainerRef.current.querySelectorAll('[data-flip-slot]')
        );
      }
      if (editingSlot) {
        const { slot } = await apiRequest<{ slot: ScheduleSlot }>(
          `/api/schedules/${editingSlot._id}`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              teacherId: formTeacherId,
              subjectId: formSubjectId,
              dayOfWeek: formDay,
              startTime: formStartTime,
              endTime: formEndTime,
              room: formRoom.trim(),
            }),
          }
        );
        setAllSlots((prev) => prev.map((s) => (s._id === slot._id ? slot : s)));
        toast.success('Schedule slot updated');
      } else {
        const { slot } = await apiRequest<{ slot: ScheduleSlot }>('/api/schedules', {
          method: 'POST',
          body: JSON.stringify({
            schoolId: activeSchool._id,
            classId: selectedClassId,
            teacherId: formTeacherId,
            subjectId: formSubjectId,
            dayOfWeek: formDay,
            startTime: formStartTime,
            endTime: formEndTime,
            room: formRoom.trim(),
          }),
        });
        setAllSlots((prev) => [...prev, slot]);
        toast.success('Added period to timetable');
      }
      setModalOpen(false);
    } catch (err) {
      pendingFlipStateRef.current = null;
      toast.error(err instanceof ApiError ? err.message : 'Schedule conflict detected');
    } finally {
      setSavingSlot(false);
    }
  };

  const handleDeleteSlot = async () => {
    if (!editingSlot) return;
    try {
      await apiRequest(`/api/schedules/${editingSlot._id}`, { method: 'DELETE' });
      setAllSlots((prev) => prev.filter((s) => s._id !== editingSlot._id));
      setModalOpen(false);
      toast.success('Removed slot from timetable');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to delete slot');
    }
  };

  const handleAutoGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSchool) return;
    if (autoScope === 'class' && !selectedClassId) {
      toast.error('Select a class first before auto-generating.');
      return;
    }

    if (autoPreviewValidation.error) {
      toast.error(autoPreviewValidation.error);
      return;
    }

    setAutoGenerating(true);
    try {
      if (gridContainerRef.current) {
        pendingFlipStateRef.current = Flip.getState(
          gridContainerRef.current.querySelectorAll('[data-flip-slot]')
        );
      }

      const res = await apiRequest<{
        slots: ScheduleSlot[];
        summary: {
          scope: 'class' | 'school';
          mode: 'fill-empty' | 'replace';
          generatedCount: number;
          replacedCount: number;
          retainedCount: number;
          classesScheduled: number;
          durationMs: number;
          unplaced: {
            className: string;
            subjectName: string;
            remainingPeriods: number;
            reason: string;
          }[];
        };
      }>('/api/schedules/auto-generate', {
        method: 'POST',
        body: JSON.stringify({
          schoolId: activeSchool._id,
          scope: autoScope,
          classId: autoScope === 'class' ? selectedClassId : null,
          mode: autoMode,
          dayPreset: autoDayPreset,
          strictSubjectMatch: autoStrictMatch,
          startTime: autoStartTime,
          endTime: autoEndTime,
          slotMinutes: Number(autoSlotMinutes) || 60,
          breakEnabled: autoBreakEnabled,
          breakLabel: autoBreakLabel.trim() || 'Lunch Break',
          breakStartTime: autoBreakStartTime,
          breakEndTime: autoBreakEndTime,
          saveTimingsToSchool: autoSaveTimings,
        }),
      });

      setAllSlots(res.slots);
      setAutoOpen(false);

      if (autoSaveTimings) {
        await refreshSchools();
      }

      const { generatedCount, classesScheduled, durationMs, unplaced } = res.summary;
      if (generatedCount === 0 && unplaced.length === 0) {
        toast.info('Subject weekly targets are already filled cleanly.');
      } else if (unplaced.length > 0) {
        toast.warning(
          `Scheduled ${generatedCount} periods across ${classesScheduled} class(es) in ${durationMs} ms. ${unplaced.length} subject target(s) skipped due to teacher availability or missing subject assignment.`
        );
      } else {
        toast.success(
          `Generated ${generatedCount} conflict-free periods across ${classesScheduled} class(es) in ${durationMs} ms.`
        );
      }

      // Refresh teacher weekly hours counters silently
      apiRequest<{ teachers: TeacherRecord[] }>(`/api/teachers?schoolId=${activeSchool._id}`)
        .then((tRes) => setTeachers(tRes.teachers))
        .catch(() => {});
    } catch (err) {
      pendingFlipStateRef.current = null;
      toast.error(err instanceof ApiError ? err.message : 'Auto-generation failed');
    } finally {
      setAutoGenerating(false);
    }
  };

  // Exports
  const handleExportCsv = async (scope: 'class' | 'school' | 'teacher') => {
    if (!activeSchool) return;
    try {
      const params = new URLSearchParams({ schoolId: activeSchool._id });
      if (scope === 'class' && selectedClassId) params.set('classId', selectedClassId);
      if (scope === 'teacher' && selectedTeacherMatrixId) {
        params.set('teacherId', selectedTeacherMatrixId);
      }
      await downloadAuthenticatedCsv(
        `/api/schedules/export?${params.toString()}`,
        `schedule-${scope}.csv`
      );
      toast.success('Schedule CSV downloaded');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'CSV export failed');
    }
  };

  const handleExportPdf = () => {
    if (!activeSchool) return;
    if (mode === 'class' && selectedClass) {
      exportSchedulePdf({
        title: `${activeSchool.name} — ${selectedClass.name}-${selectedClass.section} Weekly Timetable`,
        subtitle: `Week of ${formatWeekRange(weekMonday)} · Room ${selectedClass.roomNumber || '—'} · Class Teacher: ${selectedClass.classTeacherId?.fullName || 'Unassigned'}`,
        slots: classSlots,
        workStartTime: activeSchool.workStartTime,
        workEndTime: activeSchool.workEndTime,
        slotMinutes: activeSchool.defaultSlotMinutes,
        breakConfig: schoolBreakConfig,
      });
      toast.success('Timetable PDF downloaded');
    } else if (mode === 'teacher') {
      const tch = teachers.find((t) => t._id === selectedTeacherMatrixId);
      if (!tch) return;
      exportSchedulePdf({
        title: `${activeSchool.name} — ${tch.fullName} Teaching Schedule`,
        subtitle: `Week of ${formatWeekRange(weekMonday)} · Employee ID: ${tch.employeeCode}`,
        slots: teacherMatrixSlots,
        workStartTime: activeSchool.workStartTime,
        workEndTime: activeSchool.workEndTime,
        slotMinutes: activeSchool.defaultSlotMinutes,
        breakConfig: schoolBreakConfig,
        showClassInsteadOfTeacher: true,
      });
      toast.success('Teacher schedule PDF downloaded');
    }
  };

  const filteredTeachers = activeTeachers.filter((t) => {
    const q = teacherSearch.trim().toLowerCase();
    return (
      !q ||
      t.fullName.toLowerCase().includes(q) ||
      t.employeeCode.toLowerCase().includes(q) ||
      t.subjectIds.some((s) => s.name.toLowerCase().includes(q))
    );
  });

  const modalStartMin = parseTimeToMinutes(formStartTime);
  const modalEndMin = parseTimeToMinutes(formEndTime);

  return (
    <div className="space-y-4">
      {/* Studio Command Header */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Visual Schedule Canvas</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Drag teachers onto any day and time slot, or click any cell. Cross-class teacher overlaps are highlighted and blocked automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Toggle */}
          <div className="inline-flex rounded-lg border border-line bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setMode('class')}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                mode === 'class' ? 'bg-cobalt text-white' : 'text-ink-secondary hover:text-ink'
              )}
            >
              Class Canvas
            </button>
            <button
              type="button"
              onClick={() => setMode('teacher')}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                mode === 'teacher' ? 'bg-cobalt text-white' : 'text-ink-secondary hover:text-ink'
              )}
            >
              Teacher Load Matrix
            </button>
          </div>

          <Button
            size="sm"
            onClick={() => {
              setAutoScope(mode === 'class' && selectedClassId ? 'class' : 'school');
              setAutoStartTime(activeSchool?.workStartTime || '08:00');
              setAutoEndTime(activeSchool?.workEndTime || '15:00');
              setAutoSlotMinutes(activeSchool?.defaultSlotMinutes || 60);
              setAutoBreakEnabled(Boolean(activeSchool?.breakEnabled));
              setAutoBreakLabel(activeSchool?.breakLabel || 'Lunch Break');
              setAutoBreakStartTime(activeSchool?.breakStartTime || '12:00');
              setAutoBreakEndTime(activeSchool?.breakEndTime || '12:30');
              setAutoOpen(true);
            }}
            disabled={classes.length === 0 || subjects.length === 0 || activeTeachers.length === 0}
          >
            <Wand2 className="h-3.5 w-3.5" />
            Auto-generate
          </Button>

          {/* Export Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="sm">
                <Download className="h-3.5 w-3.5" />
                Export schedule
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={handleExportPdf}>
                <FileText className="h-4 w-4 text-cobalt" />
                Download Weekly PDF Chart
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => handleExportCsv(mode === 'class' ? 'class' : 'teacher')}
              >
                <FileSpreadsheet className="h-4 w-4 text-ok" />
                Download Current View CSV
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => handleExportCsv('school')}>
                <FileSpreadsheet className="h-4 w-4 text-ink-secondary" />
                Download Full School CSV
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Controls Bar: Class / Teacher Selector + Calendar Week Picker */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between rounded-xl border border-line bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          {mode === 'class' ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-ink-secondary">Class</span>
              <Select
                value={selectedClassId}
                onValueChange={(val) => {
                  setSelectedClassId(val);
                  setSearchParams({ classId: val });
                }}
              >
                <SelectTrigger className="w-[180px] h-8 text-xs font-semibold">
                  <SelectValue placeholder="Choose class" />
                </SelectTrigger>
                <SelectContent>
                  {classes.map((cls) => (
                    <SelectItem key={cls._id} value={cls._id}>
                      {cls.name}-{cls.section}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedClass?.classTeacherId && (
                <Badge variant="cobalt" className="hidden sm:inline-flex">
                  Class Teacher: {selectedClass.classTeacherId.fullName}
                </Badge>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-ink-muted" />
              <span className="text-xs font-medium text-ink-secondary">Teacher</span>
              <Select value={selectedTeacherMatrixId} onValueChange={setSelectedTeacherMatrixId}>
                <SelectTrigger className="w-[220px] h-8 text-xs font-semibold">
                  <SelectValue placeholder="Choose teacher" />
                </SelectTrigger>
                <SelectContent>
                  {activeTeachers.map((t) => (
                    <SelectItem key={t._id} value={t._id}>
                      {t.fullName} ({t.employeeCode})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {/* Real Calendar Week Picker */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-line bg-ground p-0.5">
            <button
              type="button"
              onClick={() => setWeekMonday((d) => addDays(d, -7))}
              aria-label="Previous week"
              className="rounded-md p-1.5 text-ink-secondary hover:bg-surface hover:text-ink"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setWeekMonday(getMondayOfWeek(new Date()))}
              className="px-2.5 py-1 text-xs font-medium text-ink hover:text-cobalt tabular"
            >
              {formatWeekRange(weekMonday)}
            </button>
            <button
              type="button"
              onClick={() => setWeekMonday((d) => addDays(d, 7))}
              aria-label="Next week"
              className="rounded-md p-1.5 text-ink-secondary hover:bg-surface hover:text-ink"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="relative">
            <Calendar className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-ink-muted" />
            <input
              type="date"
              aria-label="Jump to date"
              value={formatLocalDate(weekMonday)}
              onChange={(e) => {
                if (e.target.value) {
                  setWeekMonday(getMondayOfWeek(new Date(`${e.target.value}T00:00:00`)));
                }
              }}
              className="h-8 rounded-lg border border-line bg-surface pl-8 pr-2.5 text-xs text-ink tabular focus:border-cobalt focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Main Studio Layout */}
      {mode === 'class' ? (
        <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          <div className="grid lg:grid-cols-[248px_minmax(0,1fr)] gap-4 items-start">
            {/* Left Dock: Draggable Faculty & Subject Selector */}
            <aside className="rounded-xl border border-line bg-surface p-3.5 space-y-3">
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-semibold text-ink">Faculty Dock</h2>
                  {spotlightTeacherId && (
                    <button
                      type="button"
                      onClick={() => setSpotlightTeacherId(null)}
                      className="text-[11px] font-medium text-cobalt hover:underline"
                    >
                      Clear radar
                    </button>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  Drag onto any slot, or click a teacher to preview busy hours across other classes.
                </p>
              </div>

              {/* Subject Drag Chip Selector */}
              <div>
                <Label className="mb-1 text-[11px]">Subject on drop</Label>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setActiveSubjectChipId('auto')}
                    className={cn(
                      'rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
                      activeSubjectChipId === 'auto'
                        ? 'border-ink bg-ink text-white'
                        : 'border-line bg-ground text-ink-secondary hover:bg-subtle'
                    )}
                  >
                    Teacher's default
                  </button>
                  {subjects.map((sub) => {
                    const palette = SUBJECT_PALETTE[sub.colorToken] || SUBJECT_PALETTE.cobalt;
                    const active = activeSubjectChipId === sub._id;
                    return (
                      <button
                        key={sub._id}
                        type="button"
                        onClick={() => setActiveSubjectChipId(sub._id)}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
                          active
                            ? 'border-cobalt bg-cobalt text-white'
                            : cn(palette.bg, palette.border, palette.text)
                        )}
                      >
                        <span
                          className={cn('h-1.5 w-1.5 rounded-full', active ? 'bg-white' : palette.dot)}
                        />
                        {sub.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-ink-muted" />
                <Input
                  value={teacherSearch}
                  onChange={(e) => setTeacherSearch(e.target.value)}
                  placeholder="Filter active teachers..."
                  className="h-8 pl-8 text-xs"
                />
              </div>

              <div className="space-y-2 max-h-[470px] overflow-y-auto pr-0.5">
                {filteredTeachers.length === 0 ? (
                  <p className="py-6 text-center text-xs text-ink-muted">
                    No active teachers found.
                  </p>
                ) : (
                  filteredTeachers.map((teacher) => (
                    <DraggableTeacherCard
                      key={teacher._id}
                      teacher={teacher}
                      defaultSubjectId={teacher.subjectIds[0]?._id || subjects[0]?._id || ''}
                      spotlighted={spotlightTeacherId === teacher._id}
                      onSpotlight={() =>
                        setSpotlightTeacherId((prev) => (prev === teacher._id ? null : teacher._id))
                      }
                    />
                  ))
                )}
              </div>
            </aside>

            {/* Right: Mon-Sun Calendar-Dated Drafting Grid */}
            <div
              ref={gridContainerRef}
              className="min-w-0 rounded-xl border border-line bg-surface overflow-hidden"
            >
              {loading ? (
                <div className="p-10 text-center text-sm text-ink-muted">
                  Loading timetable canvas...
                </div>
              ) : !selectedClass ? (
                <div className="p-12 text-center text-sm text-ink-muted">
                  Create a class under Classes & Subjects to start building a timetable.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <div className="min-w-[770px]">
                    {/* Mon-Sun Header Row with real calendar dates */}
                    <div className="grid grid-cols-[78px_repeat(7,minmax(98px,1fr))] border-b border-line bg-ground">
                      <div className="px-3 py-2.5 text-[11px] font-semibold text-ink-secondary">
                        Time
                      </div>
                      {DAY_NAMES_SHORT.map((day, idx) => {
                        const dateObj = weekDates[idx];
                        const isToday = formatLocalDate(dateObj) === todayStr;
                        return (
                          <div
                            key={day}
                            className={cn(
                              'flex items-center justify-between border-l border-line px-2.5 py-2',
                              isToday && 'bg-cobalt-soft/60'
                            )}
                          >
                            <div>
                              <p
                                className={cn(
                                  'text-xs font-semibold',
                                  isToday ? 'text-cobalt' : 'text-ink'
                                )}
                              >
                                {day}
                              </p>
                              <p className="text-[11px] text-ink-muted tabular">
                                {formatShortCalendarDate(dateObj)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const firstTeaching = timeRows.find((r) => !r.isBreak);
                                openCreateModal(
                                  idx,
                                  firstTeaching?.startTime || '09:00',
                                  firstTeaching?.endTime || '10:00'
                                );
                              }}
                              title={`Add period on ${DAY_NAMES_FULL[idx]}`}
                              className="rounded-md p-1 text-ink-muted hover:bg-surface hover:text-cobalt transition-colors"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {/* Time Period Rows */}
                    {timeRows.map((row) =>
                      row.isBreak ? (
                        <div
                          key={`break-${row.startTime}`}
                          className="grid grid-cols-[78px_minmax(0,1fr)] border-b border-line bg-warn-soft/60"
                        >
                          <div className="flex flex-col justify-center px-3 py-2 text-[11px] font-medium text-warn tabular border-r border-line">
                            <span>{row.startTime}</span>
                            <span>{row.endTime}</span>
                          </div>
                          <div className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-warn">
                            <Coffee className="h-3.5 w-3.5" />
                            <span>{row.label || 'Lunch Break'}</span>
                          </div>
                        </div>
                      ) : (
                        <div
                          key={row.startTime}
                          className="grid grid-cols-[78px_repeat(7,minmax(98px,1fr))] border-b border-line last:border-b-0"
                        >
                        <div className="flex flex-col justify-center bg-ground/50 px-3 py-2 text-[11px] font-medium text-ink-secondary tabular">
                          <span>{row.startTime}</span>
                          <span className="text-ink-muted">{row.endTime}</span>
                        </div>

                        {DAY_NAMES_SHORT.map((_, dayIdx) => {
                          const cellId = `cell-${dayIdx}-${row.startTime}`;
                          const slot = classSlots.find(
                            (s) =>
                              s.dayOfWeek === dayIdx &&
                              intervalsOverlap(s.startMin, s.endMin, row.startMin, row.endMin)
                          );
                          const busyConflict =
                            radarTeacherId
                              ? findTeacherCrossClassConflict(
                                  radarTeacherId,
                                  dayIdx,
                                  row.startMin,
                                  row.endMin,
                                  movingSlotId
                                )
                              : undefined;
                          const isOccupiedConflict =
                            Boolean(activeDrag) &&
                            Boolean(slot) &&
                            slot?._id !== movingSlotId;

                          return (
                            <div key={cellId} className="border-l border-line">
                              <TimetableDropCell
                                cellId={cellId}
                                dayOfWeek={dayIdx}
                                startTime={row.startTime}
                                endTime={row.endTime}
                                startMin={row.startMin}
                                endMin={row.endMin}
                                slot={slot}
                                busyConflict={busyConflict}
                                isDraggingActive={Boolean(activeDrag)}
                                isOccupiedConflict={isOccupiedConflict}
                                onCellClick={() => {
                                  if (!slot) {
                                    openCreateModal(dayIdx, row.startTime, row.endTime);
                                  }
                                }}
                                onSlotClick={openEditModal}
                                registerCellRef={registerCellRef}
                              />
                            </div>
                          );
                        })}
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Floating Drag Overlay */}
          <DragOverlay>
            {activeDrag?.kind === 'teacher' && (
              <div className="w-48 rounded-lg border border-cobalt bg-surface p-2.5 shadow-[0_14px_30px_-8px_rgba(29,78,216,0.28)]">
                <p className="text-xs font-semibold text-ink">{activeDrag.teacher.fullName}</p>
                <p className="text-[11px] text-cobalt">Drop onto any open slot</p>
              </div>
            )}
            {activeDrag?.kind === 'slot' && (
              <div className="w-44 rounded-lg border border-cobalt bg-surface p-2.5 shadow-[0_14px_30px_-8px_rgba(29,78,216,0.28)]">
                <p className="text-xs font-semibold text-ink">
                  {activeDrag.slot.subjectId?.name}
                </p>
                <p className="text-[11px] text-ink-secondary">
                  {activeDrag.slot.teacherId?.fullName}
                </p>
              </div>
            )}
          </DragOverlay>
        </DndContext>
      ) : (
        /* Teacher Load Matrix Mode (Read-only overview across all classes for selected teacher) */
        <div className="rounded-xl border border-line bg-surface overflow-hidden">
          <div className="overflow-x-auto">
            <div className="min-w-[820px]">
              <div className="grid grid-cols-[92px_repeat(7,minmax(100px,1fr))] border-b border-line bg-ground">
                <div className="px-3 py-2.5 text-[11px] font-semibold text-ink-secondary">Time</div>
                {DAY_NAMES_SHORT.map((day, idx) => (
                  <div key={day} className="border-l border-line px-2.5 py-2">
                    <p className="text-xs font-semibold text-ink">{day}</p>
                    <p className="text-[11px] text-ink-muted tabular">
                      {formatShortCalendarDate(weekDates[idx])}
                    </p>
                  </div>
                ))}
              </div>
              {timeRows.map((row) =>
                row.isBreak ? (
                  <div
                    key={`matrix-break-${row.startTime}`}
                    className="grid grid-cols-[92px_minmax(0,1fr)] border-b border-line bg-warn-soft/60"
                  >
                    <div className="flex flex-col justify-center px-3 py-2 text-[11px] font-medium text-warn tabular border-r border-line">
                      <span>{row.startTime}</span>
                      <span>{row.endTime}</span>
                    </div>
                    <div className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-warn">
                      <Coffee className="h-3.5 w-3.5" />
                      <span>{row.label || 'Lunch Break'}</span>
                    </div>
                  </div>
                ) : (
                  <div
                    key={row.startTime}
                    className="grid grid-cols-[92px_repeat(7,minmax(100px,1fr))] border-b border-line last:border-b-0"
                  >
                  <div className="flex flex-col justify-center bg-ground/50 px-3 py-2 text-[11px] font-medium text-ink-secondary tabular">
                    <span>{row.startTime}</span>
                    <span className="text-ink-muted">{row.endTime}</span>
                  </div>
                  {DAY_NAMES_SHORT.map((_, dayIdx) => {
                    const slot = teacherMatrixSlots.find(
                      (s) =>
                        s.dayOfWeek === dayIdx &&
                        intervalsOverlap(s.startMin, s.endMin, row.startMin, row.endMin)
                    );
                    return (
                      <div key={`${dayIdx}-${row.startTime}`} className="border-l border-line min-h-[78px] p-1.5">
                        {slot ? (
                          <DraggableSlotCard
                            slot={slot}
                            showClassLabel
                            draggableEnabled={false}
                            onClick={() => {
                              setSelectedClassId(slot.classId._id);
                              setMode('class');
                              openEditModal(slot);
                            }}
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-[11px] text-ink-muted/60">
                            Free
                          </div>
                        )}
                      </div>
                    );
                  })}
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* Click-to-Assign / Edit Period Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent
          title={
            editingSlot
              ? `Edit period · ${selectedClass?.name}-${selectedClass?.section}`
              : `Assign period · ${selectedClass?.name}-${selectedClass?.section}`
          }
          description={`${DAY_NAMES_FULL[formDay]} (${formatShortCalendarDate(weekDates[formDay])}). Teachers already scheduled in another class at this overlapping time are automatically locked.`}
        >
          <form onSubmit={handleSaveModal} className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <Label>Day</Label>
                <Select value={String(formDay)} onValueChange={(v) => setFormDay(Number(v))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DAY_NAMES_FULL.map((name, idx) => (
                      <SelectItem key={name} value={String(idx)}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="slot-start">Start time</Label>
                <Input
                  id="slot-start"
                  type="time"
                  value={formStartTime}
                  onChange={(e) => setFormStartTime(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="slot-end">End time</Label>
                <Input
                  id="slot-end"
                  type="time"
                  value={formEndTime}
                  onChange={(e) => setFormEndTime(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <Label>Teacher</Label>
              <Select value={formTeacherId} onValueChange={setFormTeacherId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose available teacher" />
                </SelectTrigger>
                <SelectContent>
                  {activeTeachers.map((t) => {
                    const conflict =
                      modalEndMin > modalStartMin
                        ? findTeacherCrossClassConflict(
                            t._id,
                            formDay,
                            modalStartMin,
                            modalEndMin,
                            editingSlot?._id
                          )
                        : undefined;
                    return (
                      <SelectItem key={t._id} value={t._id} disabled={Boolean(conflict)}>
                        {t.fullName}
                        {conflict
                          ? ` — Busy in ${conflict.classId.name}-${conflict.classId.section} (${conflict.startTime}–${conflict.endTime})`
                          : ' — Available'}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <Label>Subject</Label>
                <Select value={formSubjectId} onValueChange={setFormSubjectId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {subjects.map((sub) => (
                      <SelectItem key={sub._id} value={sub._id}>
                        {sub.name} ({sub.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="slot-room">Room (optional)</Label>
                <Input
                  id="slot-room"
                  value={formRoom}
                  onChange={(e) => setFormRoom(e.target.value)}
                  placeholder="Rm 102"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              {editingSlot ? (
                <Button type="button" variant="dangerOutline" size="sm" onClick={handleDeleteSlot}>
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove slot
                </Button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={savingSlot || !formTeacherId || !formSubjectId}>
                  {savingSlot ? 'Checking...' : editingSlot ? 'Save changes' : 'Assign slot'}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Auto-Generate Timetable Dialog */}
      <Dialog open={autoOpen} onOpenChange={setAutoOpen}>
        <DialogContent
          className="max-w-xl"
          title="Auto-generate conflict-free schedule"
          description="Set class start and end hours, period length, and lunch break before running fast conflict-free scheduling."
        >
          <form onSubmit={handleAutoGenerate} className="space-y-4">
            {/* Step 1: Class Timing Window & Period Duration */}
            <div className="rounded-xl border border-line bg-ground p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-cobalt" />
                  <span className="text-xs font-semibold text-ink">Class Hours & Period Length</span>
                </div>
                <span className="text-[11px] font-medium text-ink-secondary tabular">
                  {autoPreviewValidation.rows.filter((r) => !r.isBreak).length} periods / day
                </span>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <Label htmlFor="auto-start">Start time</Label>
                  <Input
                    id="auto-start"
                    type="time"
                    value={autoStartTime}
                    onChange={(e) => setAutoStartTime(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="auto-end">End time</Label>
                  <Input
                    id="auto-end"
                    type="time"
                    value={autoEndTime}
                    onChange={(e) => setAutoEndTime(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="auto-mins">Period duration (mins)</Label>
                  <Input
                    id="auto-mins"
                    type="number"
                    min={15}
                    max={180}
                    step={5}
                    value={autoSlotMinutes}
                    onChange={(e) => setAutoSlotMinutes(Number(e.target.value))}
                    required
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-ink-muted mr-1">Quick length:</span>
                {[30, 45, 50, 60].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setAutoSlotMinutes(mins)}
                    className={cn(
                      'rounded-md border px-2 py-0.5 text-[11px] font-medium tabular transition-colors',
                      autoSlotMinutes === mins
                        ? 'border-cobalt bg-cobalt text-white'
                        : 'border-line bg-surface text-ink-secondary hover:bg-subtle'
                    )}
                  >
                    {mins} min
                  </button>
                ))}
              </div>

              {/* Lunch Break Configuration */}
              <div className="border-t border-line pt-3 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Coffee className="h-3.5 w-3.5 text-warn" />
                    <span className="text-xs font-medium text-ink">Include Lunch / Recess Break</span>
                  </div>
                  <Switch
                    checked={autoBreakEnabled}
                    onCheckedChange={setAutoBreakEnabled}
                    aria-label="Include lunch break"
                  />
                </div>

                {autoBreakEnabled && (
                  <div className="grid sm:grid-cols-3 gap-2.5">
                    <div>
                      <Label htmlFor="auto-brk-label">Break label</Label>
                      <Input
                        id="auto-brk-label"
                        value={autoBreakLabel}
                        onChange={(e) => setAutoBreakLabel(e.target.value)}
                        placeholder="Lunch Break"
                      />
                    </div>
                    <div>
                      <Label htmlFor="auto-brk-start">Break start</Label>
                      <Input
                        id="auto-brk-start"
                        type="time"
                        value={autoBreakStartTime}
                        onChange={(e) => setAutoBreakStartTime(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="auto-brk-end">Break end</Label>
                      <Input
                        id="auto-brk-end"
                        type="time"
                        value={autoBreakEndTime}
                        onChange={(e) => setAutoBreakEndTime(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Live Daily Slots Preview */}
              {autoPreviewValidation.error ? (
                <div className="rounded-lg border border-err-border bg-err-soft px-3 py-2 text-xs font-medium text-err">
                  {autoPreviewValidation.error}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {autoPreviewValidation.rows.map((r, i) =>
                    r.isBreak ? (
                      <span
                        key={`p-brk-${i}`}
                        className="inline-flex items-center gap-1 rounded-md border border-warn-border bg-warn-soft px-2 py-0.5 text-[11px] font-medium text-warn tabular"
                      >
                        <Coffee className="h-3 w-3" />
                        {r.label} ({r.startTime}–{r.endTime})
                      </span>
                    ) : (
                      <span
                        key={`p-row-${i}`}
                        className="rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] text-ink-secondary tabular"
                      >
                        {r.startTime}–{r.endTime}
                      </span>
                    )
                  )}
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Label>Schedule scope</Label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAutoScope('class')}
                    disabled={!selectedClass}
                    className={cn(
                      'rounded-lg border px-2.5 py-2 text-left transition-colors',
                      autoScope === 'class'
                        ? 'border-cobalt bg-cobalt-soft text-[#1E3A8A]'
                        : 'border-line bg-ground text-ink-secondary hover:bg-subtle'
                    )}
                  >
                    <p className="text-xs font-semibold truncate">
                      {selectedClass ? `${selectedClass.name}-${selectedClass.section}` : 'Class'}
                    </p>
                    <p className="text-[10px] opacity-80">Single class</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoScope('school')}
                    className={cn(
                      'rounded-lg border px-2.5 py-2 text-left transition-colors',
                      autoScope === 'school'
                        ? 'border-cobalt bg-cobalt-soft text-[#1E3A8A]'
                        : 'border-line bg-ground text-ink-secondary hover:bg-subtle'
                    )}
                  >
                    <p className="text-xs font-semibold">All {classes.length} classes</p>
                    <p className="text-[10px] opacity-80">School-wide</p>
                  </button>
                </div>
              </div>

              <div>
                <Label>Existing slots handling</Label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAutoMode('fill-empty')}
                    className={cn(
                      'rounded-lg border px-2.5 py-2 text-left transition-colors',
                      autoMode === 'fill-empty'
                        ? 'border-cobalt bg-cobalt-soft text-[#1E3A8A]'
                        : 'border-line bg-ground text-ink-secondary hover:bg-subtle'
                    )}
                  >
                    <p className="text-xs font-semibold">Fill open</p>
                    <p className="text-[10px] opacity-80">Keeps manual</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoMode('replace')}
                    className={cn(
                      'rounded-lg border px-2.5 py-2 text-left transition-colors',
                      autoMode === 'replace'
                        ? 'border-err bg-err-soft text-[#881337]'
                        : 'border-line bg-ground text-ink-secondary hover:bg-subtle'
                    )}
                  >
                    <p className="text-xs font-semibold">Replace all</p>
                    <p className="text-[10px] opacity-80">Rebuild fresh</p>
                  </button>
                </div>
              </div>
            </div>

            <div>
              <Label>Active teaching days</Label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'mon-fri', label: 'Mon – Fri' },
                    { id: 'mon-sat', label: 'Mon – Sat' },
                    { id: 'mon-sun', label: 'Mon – Sun' },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setAutoDayPreset(preset.id)}
                    className={cn(
                      'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                      autoDayPreset === preset.id
                        ? 'border-cobalt bg-cobalt text-white'
                        : 'border-line bg-surface text-ink-secondary hover:bg-subtle'
                    )}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-ground px-3.5 py-2">
                <div>
                  <p className="text-xs font-medium text-ink">Match teachers by assigned subject</p>
                  <p className="text-[11px] text-ink-muted">
                    Restricts assignments to specialists teaching each subject.
                  </p>
                </div>
                <Switch
                  checked={autoStrictMatch}
                  onCheckedChange={setAutoStrictMatch}
                  aria-label="Match teachers by assigned subject"
                />
              </div>

              <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-ground px-3.5 py-2">
                <div>
                  <p className="text-xs font-medium text-ink">Apply timings to school canvas grid</p>
                  <p className="text-[11px] text-ink-muted">
                    Updates canvas rows and break band to match your chosen hours.
                  </p>
                </div>
                <Switch
                  checked={autoSaveTimings}
                  onCheckedChange={setAutoSaveTimings}
                  aria-label="Apply timings to school canvas grid"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="secondary" onClick={() => setAutoOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={autoGenerating || Boolean(autoPreviewValidation.error)}
              >
                <Wand2 className="h-3.5 w-3.5" />
                {autoGenerating ? 'Optimizing...' : 'Generate schedule'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
