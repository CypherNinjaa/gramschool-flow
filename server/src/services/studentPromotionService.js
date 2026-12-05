import mongoose from 'mongoose';
import { School } from '../models/School.js';
import { ClassRoom } from '../models/ClassRoom.js';
import { Student } from '../models/Student.js';
import { ApiError } from '../utils/apiError.js';

export function computeNextAcademicSession(currentSession = '') {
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
  if (singleYear) {
    return String(Number(singleYear[1]) + 1);
  }
  return trimmed;
}

function formatClassLabel(cls) {
  if (!cls) return '';
  return cls.section ? `${cls.name}-${cls.section}` : cls.name;
}

function sortStudentsByRoll(students) {
  return [...students].sort((a, b) => {
    const numA = /^\d+$/.test(String(a.rollNumber || '').trim())
      ? parseInt(a.rollNumber, 10)
      : Number.MAX_SAFE_INTEGER;
    const numB = /^\d+$/.test(String(b.rollNumber || '').trim())
      ? parseInt(b.rollNumber, 10)
      : Number.MAX_SAFE_INTEGER;
    if (numA !== numB) return numA - numB;
    return (
      String(a.rollNumber || '').localeCompare(String(b.rollNumber || '')) ||
      String(a.fullName || '').localeCompare(String(b.fullName || ''))
    );
  });
}

function buildRollTracker(existingStudents) {
  const usedRolls = new Set();
  let maxRoll = 0;
  for (const st of existingStudents) {
    const roll = String(st.rollNumber || '').trim();
    if (!roll) continue;
    usedRolls.add(roll);
    if (/^\d+$/.test(roll)) {
      const n = parseInt(roll, 10);
      if (n > maxRoll) maxRoll = n;
    }
  }
  return { usedRolls, maxRollRef: { value: maxRoll } };
}

function allocateRollNumber(preferredRoll, usedRolls, maxRollRef) {
  const pref = String(preferredRoll || '').trim();
  if (pref && !usedRolls.has(pref)) {
    usedRolls.add(pref);
    if (/^\d+$/.test(pref)) {
      const n = parseInt(pref, 10);
      if (n > maxRollRef.value) maxRollRef.value = n;
    }
    return pref;
  }
  let candidate;
  do {
    maxRollRef.value += 1;
    candidate = String(maxRollRef.value).padStart(2, '0');
  } while (usedRolls.has(candidate));
  usedRolls.add(candidate);
  return candidate;
}

export async function promoteStudents({
  schoolId,
  studentIds,
  action,
  targetClassId,
  rollStrategy = 'keep_or_next',
  academicSession,
  note = '',
  actorId = null,
}) {
  const school = await School.findById(schoolId).lean();
  if (!school) {
    throw new ApiError(404, 'School not found.', 'SCHOOL_NOT_FOUND');
  }

  const uniqueIds = [...new Set(studentIds.map((id) => String(id)))];
  const selectedStudents = await Student.find({
    _id: { $in: uniqueIds },
    schoolId,
  }).lean();

  if (selectedStudents.length !== uniqueIds.length) {
    throw new ApiError(
      404,
      'One or more selected students were not found in this school.',
      'STUDENT_NOT_FOUND'
    );
  }

  const nonActive = selectedStudents.find((s) => s.status !== 'active');
  if (nonActive) {
    throw new ApiError(
      409,
      `${nonActive.fullName} is ${nonActive.status} and cannot be promoted.`,
      'STUDENT_NOT_ACTIVE'
    );
  }

  const classDocs = await ClassRoom.find({ schoolId }).lean();
  const classMap = new Map(classDocs.map((c) => [String(c._id), c]));
  const sessionUsed = (academicSession || school.academicSession || '').trim();
  const cleanNote = String(note || '').trim();
  const now = new Date();
  const orderedStudents = sortStudentsByRoll(selectedStudents);

  if (action === 'graduate') {
    const ops = [];
    const results = [];

    for (const st of orderedStudents) {
      const fromCls = st.classId ? classMap.get(String(st.classId)) : null;
      const fromLabel = formatClassLabel(fromCls);
      const historyEntry = {
        fromClassId: st.classId || null,
        fromClassName: fromLabel,
        toClassId: null,
        toClassName: 'Graduated (Alumni)',
        fromRollNumber: st.rollNumber,
        toRollNumber: st.rollNumber,
        academicSession: sessionUsed,
        action: 'graduated',
        note: cleanNote,
        promotedBy: actorId || null,
        promotedAt: now,
      };

      ops.push({
        updateOne: {
          filter: { _id: st._id },
          update: {
            $set: {
              status: 'graduated',
              classId: null,
              graduatedAt: now,
              graduatedSession: sessionUsed,
              graduatedFromClass: fromLabel,
            },
            $push: { promotionHistory: historyEntry },
          },
        },
      });

      results.push({
        studentId: String(st._id),
        fullName: st.fullName,
        fromClassName: fromLabel,
        toClassName: 'Graduated (Alumni)',
        fromRollNumber: st.rollNumber,
        toRollNumber: st.rollNumber,
        rollChanged: false,
      });
    }

    if (ops.length > 0) {
      await Student.bulkWrite(ops);
    }

    return {
      action: 'graduate',
      academicSession: sessionUsed,
      promotedCount: 0,
      graduatedCount: results.length,
      results,
    };
  }

  // Promote to target class
  if (!targetClassId) {
    throw new ApiError(400, 'Target class is required to promote students.', 'TARGET_CLASS_REQUIRED');
  }

  const targetClass = classMap.get(String(targetClassId));
  if (!targetClass) {
    throw new ApiError(404, 'Target class not found in this school.', 'CLASS_NOT_FOUND');
  }

  const alreadyInTarget = orderedStudents.find(
    (s) => s.classId && String(s.classId) === String(targetClass._id)
  );
  if (alreadyInTarget) {
    throw new ApiError(
      400,
      `${alreadyInTarget.fullName} is already enrolled in ${formatClassLabel(targetClass)}.`,
      'SAME_CLASS_PROMOTION'
    );
  }

  const existingTargetStudents = await Student.find({
    schoolId,
    classId: targetClass._id,
    status: 'active',
  })
    .select('_id rollNumber')
    .lean();

  const { usedRolls, maxRollRef } = buildRollTracker(existingTargetStudents);
  const toLabel = formatClassLabel(targetClass);
  const ops = [];
  const results = [];

  for (const st of orderedStudents) {
    const fromCls = st.classId ? classMap.get(String(st.classId)) : null;
    const fromLabel = formatClassLabel(fromCls);
    const preferred = rollStrategy === 'append_sequential' ? '' : st.rollNumber;
    const nextRoll = allocateRollNumber(preferred, usedRolls, maxRollRef);

    const historyEntry = {
      fromClassId: st.classId || null,
      fromClassName: fromLabel,
      toClassId: targetClass._id,
      toClassName: toLabel,
      fromRollNumber: st.rollNumber,
      toRollNumber: nextRoll,
      academicSession: sessionUsed,
      action: 'promoted',
      note: cleanNote,
      promotedBy: actorId || null,
      promotedAt: now,
    };

    ops.push({
      updateOne: {
        filter: { _id: st._id },
        update: {
          $set: {
            classId: targetClass._id,
            rollNumber: nextRoll,
          },
          $push: { promotionHistory: historyEntry },
        },
      },
    });

    results.push({
      studentId: String(st._id),
      fullName: st.fullName,
      fromClassName: fromLabel,
      toClassName: toLabel,
      fromRollNumber: st.rollNumber,
      toRollNumber: nextRoll,
      rollChanged: nextRoll !== st.rollNumber,
    });
  }

  if (ops.length > 0) {
    await Student.bulkWrite(ops);
  }

  return {
    action: 'promote',
    academicSession: sessionUsed,
    targetClass: { _id: targetClass._id, name: targetClass.name, section: targetClass.section },
    promotedCount: results.length,
    graduatedCount: 0,
    results,
  };
}

export async function rolloverAcademicYear({
  schoolId,
  mappings,
  excludeStudentIds = [],
  advanceSession = true,
  nextAcademicSession,
  note = 'Academic Year Rollover',
  actorId = null,
}) {
  const school = await School.findById(schoolId);
  if (!school) {
    throw new ApiError(404, 'School not found.', 'SCHOOL_NOT_FOUND');
  }

  const classDocs = await ClassRoom.find({ schoolId }).lean();
  const classMap = new Map(classDocs.map((c) => [String(c._id), c]));

  const seenSources = new Set();
  const normalizedMappings = [];
  let skippedClasses = 0;

  for (const m of mappings) {
    const fromId = String(m.fromClassId);
    if (seenSources.has(fromId)) {
      throw new ApiError(400, 'Duplicate source class in rollover mapping.', 'DUPLICATE_CLASS_MAPPING');
    }
    seenSources.add(fromId);

    const fromCls = classMap.get(fromId);
    if (!fromCls) {
      throw new ApiError(404, 'One or more source classes do not belong to this school.', 'CLASS_NOT_FOUND');
    }

    if (m.action === 'skip') {
      skippedClasses += 1;
      continue;
    }

    if (m.action === 'promote') {
      const toId = String(m.targetClassId || '');
      const toCls = classMap.get(toId);
      if (!toCls) {
        throw new ApiError(404, 'One or more target classes do not belong to this school.', 'CLASS_NOT_FOUND');
      }
      if (toId === fromId) {
        throw new ApiError(
          400,
          `Cannot promote ${formatClassLabel(fromCls)} into itself.`,
          'SAME_CLASS_PROMOTION'
        );
      }
      normalizedMappings.push({ action: 'promote', fromCls, toCls });
    } else {
      normalizedMappings.push({ action: 'graduate', fromCls, toCls: null });
    }
  }

  const previousSession = school.academicSession || '';
  const finalSession = advanceSession
    ? (String(nextAcademicSession || '').trim() || computeNextAcademicSession(previousSession))
    : previousSession;
  const cleanNote = String(note || 'Academic Year Rollover').trim();
  const excludeSet = new Set(excludeStudentIds.map((id) => String(id)));
  const now = new Date();

  const activeSourceClassIds = normalizedMappings.map((m) => m.fromCls._id);
  const snapshotStudents =
    activeSourceClassIds.length > 0
      ? await Student.find({
          schoolId,
          status: 'active',
          classId: { $in: activeSourceClassIds },
        }).lean()
      : [];

  const studentsBySourceClass = new Map();
  for (const st of snapshotStudents) {
    const key = String(st.classId);
    if (!studentsBySourceClass.has(key)) studentsBySourceClass.set(key, []);
    studentsBySourceClass.get(key).push(st);
  }

  const promoteBatches = [];
  const graduateBatches = [];
  const movingPromoteIds = new Set();
  let retainedCount = 0;

  for (const m of normalizedMappings) {
    const list = sortStudentsByRoll(studentsBySourceClass.get(String(m.fromCls._id)) || []);
    const moving = [];
    for (const st of list) {
      if (excludeSet.has(String(st._id))) {
        retainedCount += 1;
      } else {
        moving.push(st);
        if (m.action === 'promote') {
          movingPromoteIds.add(String(st._id));
        }
      }
    }

    if (m.action === 'promote') {
      promoteBatches.push({ fromCls: m.fromCls, toCls: m.toCls, moving });
    } else {
      graduateBatches.push({ fromCls: m.fromCls, moving });
    }
  }

  // Step A: Stage roll numbers on all moving-promote students so no E11000 can occur across simultaneous shifts or cycles
  const stageOps = [];
  const movingPromoteObjectIds = [];
  for (const batch of promoteBatches) {
    for (const st of batch.moving) {
      movingPromoteObjectIds.push(new mongoose.Types.ObjectId(st._id));
      stageOps.push({
        updateOne: {
          filter: { _id: st._id },
          update: { $set: { rollNumber: `__STAGE_${String(st._id)}` } },
        },
      });
    }
  }
  if (stageOps.length > 0) {
    await Student.bulkWrite(stageOps);
  }

  // Step B: Graduate outgoing final-year students cleanly (preserving record + attendance history)
  const graduateOps = [];
  let graduatedCount = 0;
  const classBreakdown = [];

  for (const batch of graduateBatches) {
    const fromLabel = formatClassLabel(batch.fromCls);
    for (const st of batch.moving) {
      graduatedCount += 1;
      graduateOps.push({
        updateOne: {
          filter: { _id: st._id },
          update: {
            $set: {
              status: 'graduated',
              classId: null,
              graduatedAt: now,
              graduatedSession: finalSession,
              graduatedFromClass: fromLabel,
            },
            $push: {
              promotionHistory: {
                fromClassId: batch.fromCls._id,
                fromClassName: fromLabel,
                toClassId: null,
                toClassName: 'Graduated (Alumni)',
                fromRollNumber: st.rollNumber,
                toRollNumber: st.rollNumber,
                academicSession: finalSession,
                action: 'graduated',
                note: cleanNote,
                promotedBy: actorId || null,
                promotedAt: now,
              },
            },
          },
        },
      });
    }
    classBreakdown.push({
      fromClassName: fromLabel,
      toClassName: 'Graduated (Alumni)',
      action: 'graduate',
      movedCount: batch.moving.length,
    });
  }

  if (graduateOps.length > 0) {
    await Student.bulkWrite(graduateOps);
  }

  // Step C: Build roll-number trackers for every destination class from remaining (unmoved / retained) active students
  const destClassIds = [...new Set(promoteBatches.map((b) => String(b.toCls._id)))];
  const remainingInDest =
    destClassIds.length > 0
      ? await Student.find({
          schoolId,
          status: 'active',
          classId: { $in: destClassIds },
          _id: { $nin: movingPromoteObjectIds },
        })
          .select('_id classId rollNumber')
          .lean()
      : [];

  const destTrackers = new Map();
  for (const cid of destClassIds) {
    const existingHere = remainingInDest.filter((s) => String(s.classId) === cid);
    destTrackers.set(cid, buildRollTracker(existingHere));
  }

  // Step D: Assign final destination classes and non-conflicting roll numbers in bulk
  const promoteFinalOps = [];
  let promotedCount = 0;

  for (const batch of promoteBatches) {
    const fromLabel = formatClassLabel(batch.fromCls);
    const toLabel = formatClassLabel(batch.toCls);
    const tracker = destTrackers.get(String(batch.toCls._id));

    for (const st of batch.moving) {
      promotedCount += 1;
      const nextRoll = allocateRollNumber(st.rollNumber, tracker.usedRolls, tracker.maxRollRef);
      promoteFinalOps.push({
        updateOne: {
          filter: { _id: st._id },
          update: {
            $set: {
              classId: batch.toCls._id,
              rollNumber: nextRoll,
            },
            $push: {
              promotionHistory: {
                fromClassId: batch.fromCls._id,
                fromClassName: fromLabel,
                toClassId: batch.toCls._id,
                toClassName: toLabel,
                fromRollNumber: st.rollNumber,
                toRollNumber: nextRoll,
                academicSession: finalSession,
                action: 'promoted',
                note: cleanNote,
                promotedBy: actorId || null,
                promotedAt: now,
              },
            },
          },
        },
      });
    }

    classBreakdown.push({
      fromClassName: fromLabel,
      toClassName: toLabel,
      action: 'promote',
      movedCount: batch.moving.length,
    });
  }

  if (promoteFinalOps.length > 0) {
    await Student.bulkWrite(promoteFinalOps);
  }

  // Step E: Advance academic session across School & all ClassRooms if enabled
  if (advanceSession && finalSession) {
    await Promise.all([
      School.updateOne({ _id: school._id }, { $set: { academicSession: finalSession } }),
      ClassRoom.updateMany({ schoolId: school._id }, { $set: { academicYear: finalSession } }),
    ]);
  }

  return {
    previousSession,
    academicSession: finalSession,
    promotedCount,
    graduatedCount,
    retainedCount,
    skippedClasses,
    classBreakdown,
  };
}
