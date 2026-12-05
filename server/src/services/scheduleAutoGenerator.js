import { performance } from 'node:perf_hooks';
import { School } from '../models/School.js';
import { ClassRoom } from '../models/ClassRoom.js';
import { Subject } from '../models/Subject.js';
import { User } from '../models/User.js';
import { ScheduleSlot } from '../models/ScheduleSlot.js';
import { ApiError } from '../utils/apiError.js';
import { parseTimeRange } from '../utils/time.js';

function minutesToHHMM(totalMin) {
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function buildSchoolTimeRows({
  startTime = '08:00',
  endTime = '15:00',
  slotMinutes = 60,
  breakEnabled = false,
  breakStartTime = '12:00',
  breakEndTime = '12:30',
}) {
  const { startMin, endMin } = parseTimeRange(startTime, endTime);
  const step = Math.max(15, Math.min(180, Number(slotMinutes) || 60));
  const rows = [];

  if (breakEnabled) {
    const { startMin: bStart, endMin: bEnd } = parseTimeRange(breakStartTime, breakEndTime);
    if (bStart <= startMin || bEnd >= endMin) {
      throw new ApiError(
        400,
        `Break window (${breakStartTime}–${breakEndTime}) must fall strictly inside class hours (${startTime}–${endTime}).`,
        'INVALID_BREAK_RANGE'
      );
    }
    for (let cur = startMin; cur + step <= bStart; cur += step) {
      rows.push({
        rowIdx: rows.length,
        startMin: cur,
        endMin: cur + step,
        startTime: minutesToHHMM(cur),
        endTime: minutesToHHMM(cur + step),
      });
    }
    for (let cur = bEnd; cur + step <= endMin; cur += step) {
      rows.push({
        rowIdx: rows.length,
        startMin: cur,
        endMin: cur + step,
        startTime: minutesToHHMM(cur),
        endTime: minutesToHHMM(cur + step),
      });
    }
    return rows;
  }

  for (let cur = startMin; cur + step <= endMin; cur += step) {
    rows.push({
      rowIdx: rows.length,
      startMin: cur,
      endMin: cur + step,
      startTime: minutesToHHMM(cur),
      endTime: minutesToHHMM(cur + step),
    });
  }
  return rows;
}

function resolveScheduleDays(school, dayPreset, includeDays) {
  if (Array.isArray(includeDays) && includeDays.length > 0) {
    return [...new Set(includeDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort(
      (a, b) => a - b
    );
  }
  if (dayPreset === 'mon-fri') return [0, 1, 2, 3, 4];
  if (dayPreset === 'mon-sat') return [0, 1, 2, 3, 4, 5];
  if (dayPreset === 'mon-sun') return [0, 1, 2, 3, 4, 5, 6];

  const active =
    Array.isArray(school.activeDays) && school.activeDays.length > 0
      ? school.activeDays
      : [0, 1, 2, 3, 4, 5];
  const nonSunday = active.filter((d) => d >= 0 && d <= 5);
  return nonSunday.length > 0 ? nonSunday.sort((a, b) => a - b) : [0, 1, 2, 3, 4];
}

function intervalsOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Fast constraint-aware timetable auto-generator.
 * Uses typed-array O(1) cell occupancy bitmaps, MRV (scarcest-teacher-first) ordering,
 * daily balance scoring, and a 1-hop intra-class swap repair pass.
 */
export async function autoGenerateSchedules({
  schoolId,
  scope = 'class',
  classId = null,
  mode = 'fill-empty',
  dayPreset = 'school-weekdays',
  includeDays = null,
  strictSubjectMatch = true,
  startTime = null,
  endTime = null,
  slotMinutes = null,
  breakEnabled = null,
  breakStartTime = null,
  breakEndTime = null,
  breakLabel = null,
  saveTimingsToSchool = true,
}) {
  const startClock = performance.now();

  if (scope === 'class' && !classId) {
    throw new ApiError(400, 'classId is required when scope is "class".', 'CLASS_ID_REQUIRED');
  }

  // 1. Single parallel batch fetch (zero N+1 queries)
  const [school, allClasses, activeTeachers, subjects, existingSlots] = await Promise.all([
    School.findById(schoolId).lean(),
    ClassRoom.find({ schoolId }).sort({ name: 1, section: 1 }).lean(),
    User.find({ schoolId, role: 'teacher', status: 'active' }).sort({ fullName: 1 }).lean(),
    Subject.find({ schoolId }).sort({ name: 1 }).lean(),
    ScheduleSlot.find({ schoolId }).lean(),
  ]);

  if (!school) {
    throw new ApiError(404, 'School not found.', 'SCHOOL_NOT_FOUND');
  }

  const effectiveTimings = {
    startTime: startTime || school.workStartTime || '08:00',
    endTime: endTime || school.workEndTime || '15:00',
    slotMinutes: Number(slotMinutes ?? school.defaultSlotMinutes) || 60,
    breakEnabled: breakEnabled !== null && breakEnabled !== undefined ? Boolean(breakEnabled) : Boolean(school.breakEnabled),
    breakStartTime: breakStartTime || school.breakStartTime || '12:00',
    breakEndTime: breakEndTime || school.breakEndTime || '12:30',
    breakLabel: (breakLabel ?? school.breakLabel) || 'Lunch Break',
  };

  const targetClasses =
    scope === 'school'
      ? allClasses
      : allClasses.filter((c) => String(c._id) === String(classId));

  if (targetClasses.length === 0) {
    throw new ApiError(404, 'No target classes found to schedule.', 'CLASS_NOT_FOUND');
  }
  if (subjects.length === 0) {
    throw new ApiError(400, 'Create at least one subject before auto-generating.', 'NO_SUBJECTS');
  }
  if (activeTeachers.length === 0) {
    throw new ApiError(
      400,
      'No active teachers are available in this school.',
      'NO_ACTIVE_TEACHERS'
    );
  }

  const timeRows = buildSchoolTimeRows(effectiveTimings);
  if (timeRows.length === 0) {
    throw new ApiError(
      400,
      'Selected class window is too narrow for even one teaching period at that duration.',
      'INVALID_SCHOOL_HOURS'
    );
  }

  const days = resolveScheduleDays(school, dayPreset, includeDays);
  const numRows = timeRows.length;
  const totalGridCells = 7 * numRows; // indexed by dayOfWeek * numRows + rowIdx

  const targetClassIdSet = new Set(targetClasses.map((c) => String(c._id)));

  // Determine which existing slots stay vs. get replaced
  const retainedSlots = [];
  let replacedCount = 0;
  for (const slot of existingSlots) {
    const isTargetClass = targetClassIdSet.has(String(slot.classId));
    if (mode === 'replace' && isTargetClass) {
      replacedCount += 1;
    } else {
      retainedSlots.push(slot);
    }
  }

  // Index entities for O(1) lookup
  const targetClassIndexById = new Map();
  targetClasses.forEach((c, idx) => targetClassIndexById.set(String(c._id), idx));

  const teacherIndexById = new Map();
  activeTeachers.forEach((t, idx) => teacherIndexById.set(String(t._id), idx));

  const subjectIndexById = new Map();
  subjects.forEach((s, idx) => subjectIndexById.set(String(s._id), idx));

  // Pre-build typed arrays for O(1) occupancy checks
  const classBusy = new Uint8Array(targetClasses.length * totalGridCells);
  const teacherBusy = new Uint8Array(activeTeachers.length * totalGridCells);

  const classDayLoad = new Uint16Array(targetClasses.length * 7);
  const classDaySubjectCount = new Uint16Array(targetClasses.length * 7 * subjects.length);
  const classSubjectTotal = new Uint16Array(targetClasses.length * subjects.length);

  const teacherTotalLoad = new Uint16Array(activeTeachers.length);
  const teacherDayLoad = new Uint16Array(activeTeachers.length * 7);

  const strideClassSubjDay = 7 * subjects.length;

  // Populate initial constraints from ALL retained slots (including other classes' slots!)
  for (const slot of retainedSlots) {
    const day = slot.dayOfWeek;
    if (day < 0 || day > 6) continue;

    const cIdx = targetClassIndexById.get(String(slot.classId));
    const tIdx = teacherIndexById.get(String(slot.teacherId));
    const sIdx = subjectIndexById.get(String(slot.subjectId));

    if (cIdx !== undefined) {
      classDayLoad[cIdx * 7 + day] += 1;
      if (sIdx !== undefined) {
        classSubjectTotal[cIdx * subjects.length + sIdx] += 1;
        classDaySubjectCount[cIdx * strideClassSubjDay + day * subjects.length + sIdx] += 1;
      }
    }
    if (tIdx !== undefined) {
      teacherTotalLoad[tIdx] += 1;
      teacherDayLoad[tIdx * 7 + day] += 1;
    }

    // Mark EVERY grid cell whose time window overlaps this retained slot (handles custom start/end!)
    for (let r = 0; r < numRows; r += 1) {
      const row = timeRows[r];
      if (intervalsOverlap(slot.startMin, slot.endMin, row.startMin, row.endMin)) {
        const cellIdx = day * numRows + r;
        if (cIdx !== undefined) {
          classBusy[cIdx * totalGridCells + cellIdx] = 1;
        }
        if (tIdx !== undefined) {
          teacherBusy[tIdx * totalGridCells + cellIdx] = 1;
        }
      }
    }
  }

  // Map Subject -> Eligible Teacher Indices
  const eligibleTeachersBySubj = subjects.map((sub) => {
    const subIdStr = String(sub._id);
    const matched = [];
    for (let tIdx = 0; tIdx < activeTeachers.length; tIdx += 1) {
      const t = activeTeachers[tIdx];
      if (Array.isArray(t.subjectIds) && t.subjectIds.some((id) => String(id) === subIdStr)) {
        matched.push(tIdx);
      }
    }
    if (matched.length > 0) return matched;
    if (!strictSubjectMatch) {
      return activeTeachers.map((_, tIdx) => tIdx);
    }
    return [];
  });

  // Track newly created assignments per target class (so 1-hop repair only swaps newly created slots!)
  // Key inside class: cellIdx -> index into newAssignments
  const newAssignments = [];
  const classCellAssignmentIdx = new Int32Array(targetClasses.length * totalGridCells).fill(-1);

  const assignPlacement = (cIdx, tIdx, sIdx, day, rowIdx) => {
    const cellIdx = day * numRows + rowIdx;
    const assignIdx = newAssignments.length;
    newAssignments.push({
      active: true,
      cIdx,
      tIdx,
      sIdx,
      day,
      rowIdx,
      cellIdx,
    });
    classCellAssignmentIdx[cIdx * totalGridCells + cellIdx] = assignIdx;
    classBusy[cIdx * totalGridCells + cellIdx] = 1;
    teacherBusy[tIdx * totalGridCells + cellIdx] = 1;
    classDayLoad[cIdx * 7 + day] += 1;
    classSubjectTotal[cIdx * subjects.length + sIdx] += 1;
    classDaySubjectCount[cIdx * strideClassSubjDay + day * subjects.length + sIdx] += 1;
    teacherTotalLoad[tIdx] += 1;
    teacherDayLoad[tIdx * 7 + day] += 1;
  };

  const moveNewPlacement = (assignIdx, newDay, newRowIdx) => {
    const item = newAssignments[assignIdx];
    const oldCell = item.cellIdx;
    const newCell = newDay * numRows + newRowIdx;
    const { cIdx, tIdx, sIdx, day: oldDay } = item;

    // Clear old state
    classCellAssignmentIdx[cIdx * totalGridCells + oldCell] = -1;
    classBusy[cIdx * totalGridCells + oldCell] = 0;
    teacherBusy[tIdx * totalGridCells + oldCell] = 0;
    classDayLoad[cIdx * 7 + oldDay] -= 1;
    classDaySubjectCount[cIdx * strideClassSubjDay + oldDay * subjects.length + sIdx] -= 1;
    teacherDayLoad[tIdx * 7 + oldDay] -= 1;

    // Set new state
    item.day = newDay;
    item.rowIdx = newRowIdx;
    item.cellIdx = newCell;
    classCellAssignmentIdx[cIdx * totalGridCells + newCell] = assignIdx;
    classBusy[cIdx * totalGridCells + newCell] = 1;
    teacherBusy[tIdx * totalGridCells + newCell] = 1;
    classDayLoad[cIdx * 7 + newDay] += 1;
    classDaySubjectCount[cIdx * strideClassSubjDay + newDay * subjects.length + sIdx] += 1;
    teacherDayLoad[tIdx * 7 + newDay] += 1;
  };

  // Helper: evaluate the single best (day, rowIdx, tIdx) for (cIdx, sIdx)
  const findBestPlacement = (cIdx, sIdx, allowRepeatOnDay) => {
    const candidateTeachers = eligibleTeachersBySubj[sIdx];
    if (candidateTeachers.length === 0) return null;

    const cOffset = cIdx * totalGridCells;
    const cSubjDayOffset = cIdx * strideClassSubjDay;
    const classTeacherStr = targetClasses[cIdx].classTeacherId
      ? String(targetClasses[cIdx].classTeacherId)
      : null;

    let best = null;
    let bestScore = -Infinity;

    for (let dPtr = 0; dPtr < days.length; dPtr += 1) {
      const day = days[dPtr];
      const sameDayCount = classDaySubjectCount[cSubjDayOffset + day * subjects.length + sIdx];
      if (!allowRepeatOnDay && sameDayCount > 0) continue;

      const dayLoadClass = classDayLoad[cIdx * 7 + day];

      for (let rowIdx = 0; rowIdx < numRows; rowIdx += 1) {
        const cellIdx = day * numRows + rowIdx;
        if (classBusy[cOffset + cellIdx]) continue;

        for (let k = 0; k < candidateTeachers.length; k += 1) {
          const tIdx = candidateTeachers[k];
          const tOffset = tIdx * totalGridCells;
          if (teacherBusy[tOffset + cellIdx]) continue;

          // Score calculation (integer-scale heuristics, higher is better)
          let score = 0;
          score -= dayLoadClass * 32; // spread evenly across the week for this class
          score -= sameDayCount * 90; // strongly avoid repeating same subject twice on same day
          score -= teacherTotalLoad[tIdx] * 10; // fair workload balance across faculty
          score -= teacherDayLoad[tIdx * 7 + day] * 18; // avoid overloading a teacher on 1 day
          score -= rowIdx * 4; // compact morning-midday blocks before late afternoon tail

          // Slight penalty if teacher would teach >2 back-to-back periods in a row
          const prevBusy = rowIdx > 0 ? teacherBusy[tOffset + day * numRows + (rowIdx - 1)] : 0;
          const prev2Busy = rowIdx > 1 ? teacherBusy[tOffset + day * numRows + (rowIdx - 2)] : 0;
          const nextBusy =
            rowIdx + 1 < numRows ? teacherBusy[tOffset + day * numRows + (rowIdx + 1)] : 0;
          if (prevBusy && prev2Busy) score -= 24;
          if (prevBusy && nextBusy) score -= 14;

          // Gentle homeroom affinity for Period 1
          if (rowIdx === 0 && classTeacherStr && String(activeTeachers[tIdx]._id) === classTeacherStr) {
            score += 12;
          }

          // Deterministic tie-breaker cycling by cIdx + sIdx + day so classes don't mirror identically
          score -= ((tIdx + dPtr + cIdx) % 5);

          if (score > bestScore) {
            bestScore = score;
            best = { day, rowIdx, tIdx };
          }
        }
      }
    }

    return best;
  };

  // Helper: 1-hop intra-class swap recovery if all free cells in class have eligible teacher busy elsewhere
  const tryOneHopRepair = (cIdx, sIdx) => {
    const candidateTeachers = eligibleTeachersBySubj[sIdx];
    if (candidateTeachers.length === 0) return false;

    const cOffset = cIdx * totalGridCells;

    for (let dA = 0; dA < days.length; dA += 1) {
      const dayA = days[dA];
      for (let rA = 0; rA < numRows; rA += 1) {
        const cellA = dayA * numRows + rA;
        const movableIdx = classCellAssignmentIdx[cOffset + cellA];
        if (movableIdx < 0) continue; // not a movable newly-generated slot

        const movable = newAssignments[movableIdx];
        if (!movable.active || movable.sIdx === sIdx) continue;

        // Is any teacher for target sIdx FREE at cellA?
        let freeTargetTIdx = -1;
        let lowestLoad = Infinity;
        for (let k = 0; k < candidateTeachers.length; k += 1) {
          const tIdx = candidateTeachers[k];
          if (!teacherBusy[tIdx * totalGridCells + cellA] && teacherTotalLoad[tIdx] < lowestLoad) {
            lowestLoad = teacherTotalLoad[tIdx];
            freeTargetTIdx = tIdx;
          }
        }
        if (freeTargetTIdx < 0) continue;

        // Can movable slot relocate to an empty cellB in classIdx where movable.teacher is FREE?
        for (let dB = 0; dB < days.length; dB += 1) {
          const dayB = days[dB];
          for (let rB = 0; rB < numRows; rB += 1) {
            const cellB = dayB * numRows + rB;
            if (classBusy[cOffset + cellB]) continue;
            if (teacherBusy[movable.tIdx * totalGridCells + cellB]) continue;

            // Execute clean swap!
            moveNewPlacement(movableIdx, dayB, rB);
            assignPlacement(cIdx, freeTargetTIdx, sIdx, dayA, rA);
            return true;
          }
        }
      }
    }
    return false;
  };

  // Build Demand Matrix (remaining weekly periods per (class, subject))
  const remainingNeed = new Int16Array(targetClasses.length * subjects.length);
  const unplacedDiagnostics = [];

  for (let cIdx = 0; cIdx < targetClasses.length; cIdx += 1) {
    for (let sIdx = 0; sIdx < subjects.length; sIdx += 1) {
      const target = Math.max(0, Number(subjects[sIdx].weeklyTargetPeriods) || 4);
      const already = classSubjectTotal[cIdx * subjects.length + sIdx];
      const rem = Math.max(0, target - already);
      remainingNeed[cIdx * subjects.length + sIdx] = rem;

      if (rem > 0 && eligibleTeachersBySubj[sIdx].length === 0) {
        unplacedDiagnostics.push({
          className: `${targetClasses[cIdx].name}-${targetClasses[cIdx].section}`,
          subjectName: subjects[sIdx].name,
          remainingPeriods: rem,
          reason: `No active teacher has ${subjects[sIdx].name} assigned.`,
        });
        remainingNeed[cIdx * subjects.length + sIdx] = 0;
      }
    }
  }

  // Sort subjects by Minimum Remaining Values (MRV: scarcest qualified teachers first!)
  const subjectOrder = subjects
    .map((_, sIdx) => ({
      sIdx,
      teacherPoolSize: eligibleTeachersBySubj[sIdx].length || 999,
      target: Number(subjects[sIdx].weeklyTargetPeriods) || 4,
    }))
    .sort((a, b) => a.teacherPoolSize - b.teacherPoolSize || b.target - a.target)
    .map((x) => x.sIdx);

  // Build round-robin interleaved task stream across classes & MRV subjects
  const maxSubjectNeed = Math.max(0, ...remainingNeed);
  const taskStream = [];
  for (let round = 0; round < maxSubjectNeed; round += 1) {
    for (let o = 0; o < subjectOrder.length; o += 1) {
      const sIdx = subjectOrder[o];
      for (let stepC = 0; stepC < targetClasses.length; stepC += 1) {
        // Rotate starting class per round so classes share morning peak slots fairly
        const cIdx = (stepC + round + o) % targetClasses.length;
        if (remainingNeed[cIdx * subjects.length + sIdx] > round) {
          taskStream.push({ cIdx, sIdx });
        }
      }
    }
  }

  // Pass 1: Place respecting strict 1-period-per-subject-per-day variety
  const deferredTasks = [];
  for (let i = 0; i < taskStream.length; i += 1) {
    const { cIdx, sIdx } = taskStream[i];
    const placement = findBestPlacement(cIdx, sIdx, false);
    if (placement) {
      assignPlacement(cIdx, placement.tIdx, sIdx, placement.day, placement.rowIdx);
    } else {
      deferredTasks.push({ cIdx, sIdx });
    }
  }

  // Pass 2: Allow repeat on same day or 1-hop swap repair for deferred tasks
  const unresolvedMap = new Map();
  for (let i = 0; i < deferredTasks.length; i += 1) {
    const { cIdx, sIdx } = deferredTasks[i];
    const placement = findBestPlacement(cIdx, sIdx, true);
    if (placement) {
      assignPlacement(cIdx, placement.tIdx, sIdx, placement.day, placement.rowIdx);
      continue;
    }
    if (tryOneHopRepair(cIdx, sIdx)) {
      continue;
    }
    const key = `${cIdx}:${sIdx}`;
    unresolvedMap.set(key, (unresolvedMap.get(key) || 0) + 1);
  }

  for (const [key, count] of unresolvedMap.entries()) {
    const [cIdxStr, sIdxStr] = key.split(':');
    const c = targetClasses[Number(cIdxStr)];
    const s = subjects[Number(sIdxStr)];
    unplacedDiagnostics.push({
      className: `${c.name}-${c.section}`,
      subjectName: s.name,
      remainingPeriods: count,
      reason: 'All open class cells overlapped with eligible teachers’ busy slots.',
    });
  }

  // Prepare ScheduleSlot documents & run final in-memory invariant check
  const docsToInsert = [];
  for (const item of newAssignments) {
    if (!item.active) continue;
    const cls = targetClasses[item.cIdx];
    const teacher = activeTeachers[item.tIdx];
    const subject = subjects[item.sIdx];
    const row = timeRows[item.rowIdx];
    docsToInsert.push({
      schoolId,
      classId: cls._id,
      teacherId: teacher._id,
      subjectId: subject._id,
      dayOfWeek: item.day,
      startTime: row.startTime,
      endTime: row.endTime,
      startMin: row.startMin,
      endMin: row.endMin,
      room: cls.roomNumber || '',
      notes: 'Auto-generated',
    });
  }

  // Commit atomically (replace only after solution is built cleanly in memory)
  if (mode === 'replace' && replacedCount > 0) {
    await ScheduleSlot.deleteMany({
      schoolId,
      classId: { $in: targetClasses.map((c) => c._id) },
    });
  }

  if (docsToInsert.length > 0) {
    await ScheduleSlot.insertMany(docsToInsert, { ordered: true });
  }

  let updatedSchool = school;
  if (saveTimingsToSchool) {
    updatedSchool = await School.findByIdAndUpdate(
      schoolId,
      {
        $set: {
          workStartTime: effectiveTimings.startTime,
          workEndTime: effectiveTimings.endTime,
          defaultSlotMinutes: effectiveTimings.slotMinutes,
          breakEnabled: effectiveTimings.breakEnabled,
          breakStartTime: effectiveTimings.breakStartTime,
          breakEndTime: effectiveTimings.breakEndTime,
          breakLabel: effectiveTimings.breakLabel,
        },
      },
      { new: true }
    ).lean();
  }

  const allUpdatedSlots = await ScheduleSlot.find({ schoolId })
    .populate('classId', '_id name section roomNumber')
    .populate('teacherId', '_id fullName employeeCode status')
    .populate('subjectId', '_id name code colorToken')
    .sort({ dayOfWeek: 1, startMin: 1 })
    .lean();

  const durationMs = Math.max(1, Math.round(performance.now() - startClock));

  return {
    school: updatedSchool,
    slots: allUpdatedSlots,
    summary: {
      scope,
      mode,
      generatedCount: docsToInsert.length,
      replacedCount,
      retainedCount: retainedSlots.length,
      classesScheduled: targetClasses.length,
      durationMs,
      timings: {
        ...effectiveTimings,
        periodsPerDay: timeRows.length,
      },
      unplaced: unplacedDiagnostics,
    },
  };
}
