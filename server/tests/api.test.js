process.env.NODE_ENV = 'test';

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { School } from '../src/models/School.js';
import { User } from '../src/models/User.js';
import { ClassRoom } from '../src/models/ClassRoom.js';
import { Subject } from '../src/models/Subject.js';
import { Student } from '../src/models/Student.js';
import { ScheduleSlot } from '../src/models/ScheduleSlot.js';
import { AttendanceRecord } from '../src/models/AttendanceRecord.js';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/school_studio_test_db';

let server;
let baseUrl;

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await response.json();
    return { status: response.status, headers: response.headers, data };
  }
  const rawBuffer = Buffer.from(await response.arrayBuffer());
  const data = rawBuffer.toString('utf8');
  return { status: response.status, headers: response.headers, data, rawBuffer };
}

describe('School Studio OS API Integration Tests', () => {
  let schoolId;
  let adminToken;
  let teacherAToken;
  let teacherBToken;
  let subjectTeacherToken;

  let teacherAId;
  let teacherBId;
  let subjectTeacherId;
  let grade1Id;
  let grade2Id;
  let unassignedClassId;
  let mathSubjectId;
  let scienceSubjectId;
  let grade1StudentIds = [];

  before(async () => {
    await connectDB(TEST_DB_URI);
    await mongoose.connection.dropDatabase();

    await Promise.all([
      School.syncIndexes(),
      User.syncIndexes(),
      ClassRoom.syncIndexes(),
      Subject.syncIndexes(),
      Student.syncIndexes(),
      ScheduleSlot.syncIndexes(),
      AttendanceRecord.syncIndexes(),
    ]);

    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    // Bootstrap baseline school + admin directly so we can test everything via HTTP
    const school = await School.create({
      name: 'Test Oakridge Academy',
      code: 'TEST-OAK',
      workStartTime: '08:00',
      workEndTime: '15:00',
    });
    schoolId = String(school._id);

    const adminHash = await bcrypt.hash('Admin@123', 10);
    await User.create({
      schoolId: school._id,
      fullName: 'Test Principal',
      email: 'admin@test.edu',
      employeeCode: 'ADM-T01',
      passwordHash: adminHash,
      role: 'admin',
      status: 'active',
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
    }
    await disconnectDB();
  });

  it('GET /api/health returns service status', async () => {
    const res = await api('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.data.status, 'ok');
    assert.equal(res.data.service, 'school-studio-api');
    assert.ok(res.data.timestamp);
  });

  it('Admin login works by email and employeeCode, and /api/auth/me works', async () => {
    const resEmail = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@test.edu', password: 'Admin@123' },
    });
    assert.equal(resEmail.status, 200);
    assert.ok(resEmail.data.token);
    assert.equal(resEmail.data.user.role, 'admin');
    assert.equal(resEmail.data.user.assignedClass, null);
    adminToken = resEmail.data.token;

    const resCode = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'ADM-T01', password: 'Admin@123' },
    });
    assert.equal(resCode.status, 200);
    assert.equal(resCode.data.user.employeeCode, 'ADM-T01');

    const meRes = await api('/api/auth/me', { token: adminToken });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.user.email, 'admin@test.edu');
  });

  it('Admin full CRUD for Schools, Subjects, Teachers, Classes, and Students', async () => {
    // 1. Create & update a second school
    const createSchool = await api('/api/schools', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Test Riverdale School',
        code: 'TEST-RIV',
        board: 'ICSE',
      },
    });
    assert.equal(createSchool.status, 201);
    const secondSchoolId = createSchool.data.school._id;

    const patchSchool = await api(`/api/schools/${secondSchoolId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { board: 'CBSE', phone: '+91 99999 00000' },
    });
    assert.equal(patchSchool.status, 200);
    assert.equal(patchSchool.data.school.board, 'CBSE');

    const listSchools = await api('/api/schools', { token: adminToken });
    assert.equal(listSchools.status, 200);
    assert.equal(listSchools.data.schools.length, 2);

    // 2. Subjects CRUD
    const mathRes = await api('/api/subjects', {
      method: 'POST',
      token: adminToken,
      body: { schoolId, name: 'Mathematics', code: 'MTH-1', colorToken: 'cobalt' },
    });
    assert.equal(mathRes.status, 201);
    mathSubjectId = mathRes.data.subject._id;

    const sciRes = await api('/api/subjects', {
      method: 'POST',
      token: adminToken,
      body: { schoolId, name: 'Science', code: 'SCI-1', colorToken: 'teal' },
    });
    assert.equal(sciRes.status, 201);
    scienceSubjectId = sciRes.data.subject._id;

    const tempSubRes = await api('/api/subjects', {
      method: 'POST',
      token: adminToken,
      body: { schoolId, name: 'Art', code: 'ART-1', colorToken: 'coral' },
    });
    assert.equal(tempSubRes.status, 201);
    const tempSubId = tempSubRes.data.subject._id;

    const patchSub = await api(`/api/subjects/${tempSubId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { name: 'Fine Arts', weeklyTargetPeriods: 3 },
    });
    assert.equal(patchSub.status, 200);
    assert.equal(patchSub.data.subject.name, 'Fine Arts');

    const delSub = await api(`/api/subjects/${tempSubId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delSub.status, 200);
    assert.equal(delSub.data.deleted, true);

    // 3. Create Teachers
    const tARes = await api('/api/teachers', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        fullName: 'Teacher Alpha',
        email: 'alpha@test.edu',
        employeeCode: 'TCH-A',
        password: 'Password@123',
        specialization: 'Mathematics',
        subjectIds: [mathSubjectId],
      },
    });
    assert.equal(tARes.status, 201);
    teacherAId = tARes.data.teacher._id;

    const tBRes = await api('/api/teachers', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        fullName: 'Teacher Beta',
        email: 'beta@test.edu',
        employeeCode: 'TCH-B',
        password: 'Password@123',
        specialization: 'Science',
        subjectIds: [scienceSubjectId],
      },
    });
    assert.equal(tBRes.status, 201);
    teacherBId = tBRes.data.teacher._id;

    const tSubRes = await api('/api/teachers', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        fullName: 'Subject Only Teacher',
        email: 'subject@test.edu',
        employeeCode: 'TCH-S',
        password: 'Password@123',
        specialization: 'Computer Science',
      },
    });
    assert.equal(tSubRes.status, 201);
    subjectTeacherId = tSubRes.data.teacher._id;

    // Temp teacher for full lifecycle (reset password, patch, delete)
    const tTempRes = await api('/api/teachers', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        fullName: 'Temp Teacher',
        email: 'temp@test.edu',
        employeeCode: 'TCH-TMP',
        password: 'Password@123',
      },
    });
    assert.equal(tTempRes.status, 201);
    const tempTeacherId = tTempRes.data.teacher._id;

    const patchTemp = await api(`/api/teachers/${tempTeacherId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { specialization: 'History', phone: '+91 90000 00001' },
    });
    assert.equal(patchTemp.status, 200);
    assert.equal(patchTemp.data.teacher.specialization, 'History');

    const resetRes = await api(`/api/teachers/${tempTeacherId}/reset-password`, {
      method: 'PATCH',
      token: adminToken,
      body: { password: 'NewPassword@456' },
    });
    assert.equal(resetRes.status, 200);

    const tempLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'temp@test.edu', password: 'NewPassword@456' },
    });
    assert.equal(tempLogin.status, 200);

    const delTeacher = await api(`/api/teachers/${tempTeacherId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delTeacher.status, 200);
    assert.equal(delTeacher.data.deleted, true);

    // 4. Classes CRUD & 1-class-per-teacher enforcement
    const g1Res = await api('/api/classes', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        name: 'Grade 1',
        section: 'A',
        roomNumber: '101',
        classTeacherId: teacherAId,
      },
    });
    assert.equal(g1Res.status, 201);
    grade1Id = g1Res.data.classRoom._id;

    // Assigning Teacher A as Class Teacher of Grade 2 MUST fail with 409!
    const g2ConflictRes = await api('/api/classes', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        name: 'Grade 2',
        section: 'A',
        roomNumber: '102',
        classTeacherId: teacherAId,
      },
    });
    assert.equal(g2ConflictRes.status, 409);
    assert.equal(g2ConflictRes.data.code, 'CLASS_TEACHER_ALREADY_ASSIGNED');

    // Create Grade 2 with Teacher B
    const g2Res = await api('/api/classes', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        name: 'Grade 2',
        section: 'A',
        roomNumber: '102',
        classTeacherId: teacherBId,
      },
    });
    assert.equal(g2Res.status, 201);
    grade2Id = g2Res.data.classRoom._id;

    // Create Unassigned Grade 3
    const g3Res = await api('/api/classes', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        name: 'Grade 3',
        section: 'A',
        roomNumber: '103',
      },
    });
    assert.equal(g3Res.status, 201);
    unassignedClassId = g3Res.data.classRoom._id;

    // PATCH /:id/class-teacher trying to assign Teacher A to Grade 3 -> 409!
    const assignConflict = await api(`/api/classes/${unassignedClassId}/class-teacher`, {
      method: 'PATCH',
      token: adminToken,
      body: { classTeacherId: teacherAId },
    });
    assert.equal(assignConflict.status, 409);
    assert.equal(assignConflict.data.code, 'CLASS_TEACHER_ALREADY_ASSIGNED');

    // Temp class create + patch + delete
    const tempClassRes = await api('/api/classes', {
      method: 'POST',
      token: adminToken,
      body: { schoolId, name: 'Grade 9', section: 'Z', roomNumber: '909' },
    });
    assert.equal(tempClassRes.status, 201);
    const tempClassId = tempClassRes.data.classRoom._id;

    const patchClassRes = await api(`/api/classes/${tempClassId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { roomNumber: '910' },
    });
    assert.equal(patchClassRes.status, 200);
    assert.equal(patchClassRes.data.classRoom.roomNumber, '910');

    const delClassRes = await api(`/api/classes/${tempClassId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delClassRes.status, 200);
    assert.equal(delClassRes.data.deleted, true);

    // 5. Students CRUD
    const s1 = await api('/api/students', {
      method: 'POST',
      token: adminToken,
      body: {
        classId: grade1Id,
        rollNumber: '01',
        fullName: 'Aarav One',
        guardianName: 'Parent One',
        guardianPhone: '+91 98000 00001',
        gender: 'male',
      },
    });
    assert.equal(s1.status, 201);

    const s2 = await api('/api/students', {
      method: 'POST',
      token: adminToken,
      body: {
        classId: grade1Id,
        rollNumber: '02',
        fullName: 'Diya Two',
        guardianName: 'Parent Two',
        guardianPhone: '+91 98000 00002',
        gender: 'female',
      },
    });
    assert.equal(s2.status, 201);
    grade1StudentIds = [s1.data.student._id, s2.data.student._id];

    const s3 = await api('/api/students', {
      method: 'POST',
      token: adminToken,
      body: {
        classId: grade2Id,
        rollNumber: '01',
        fullName: 'Kabir GradeTwo',
      },
    });
    assert.equal(s3.status, 201);

    // Update & delete a temporary student
    const sTemp = await api('/api/students', {
      method: 'POST',
      token: adminToken,
      body: { classId: grade1Id, rollNumber: '99', fullName: 'Temp Student' },
    });
    assert.equal(sTemp.status, 201);
    const sTempId = sTemp.data.student._id;

    const patchStudent = await api(`/api/students/${sTempId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { fullName: 'Temp Student Updated', classId: grade2Id },
    });
    assert.equal(patchStudent.status, 200);
    assert.equal(patchStudent.data.student.classId._id, grade2Id);

    const delStudent = await api(`/api/students/${sTempId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delStudent.status, 200);
    assert.equal(delStudent.data.deleted, true);
  });

  it('Teacher login + blocked & deactivated teachers are rejected on login and with existing token', async () => {
    const loginA = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'alpha@test.edu', password: 'Password@123' },
    });
    assert.equal(loginA.status, 200);
    assert.equal(loginA.data.user.assignedClass._id, grade1Id);
    teacherAToken = loginA.data.token;

    const loginB = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'TCH-B', password: 'Password@123' },
    });
    assert.equal(loginB.status, 200);
    assert.equal(loginB.data.user.assignedClass._id, grade2Id);
    teacherBToken = loginB.data.token;

    const loginSub = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'subject@test.edu', password: 'Password@123' },
    });
    assert.equal(loginSub.status, 200);
    assert.equal(loginSub.data.user.assignedClass, null);
    subjectTeacherToken = loginSub.data.token;

    // Teacher only sees their own school
    const teacherSchools = await api('/api/schools', { token: teacherAToken });
    assert.equal(teacherSchools.status, 200);
    assert.equal(teacherSchools.data.schools.length, 1);
    assert.equal(teacherSchools.data.schools[0]._id, schoolId);

    // Block Subject Teacher -> existing token & new login both get 403 ACCOUNT_BLOCKED
    const blockRes = await api(`/api/teachers/${subjectTeacherId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'blocked' },
    });
    assert.equal(blockRes.status, 200);
    assert.equal(blockRes.data.teacher.status, 'blocked');

    const blockedMe = await api('/api/auth/me', { token: subjectTeacherToken });
    assert.equal(blockedMe.status, 403);
    assert.equal(blockedMe.data.code, 'ACCOUNT_BLOCKED');

    const blockedLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'subject@test.edu', password: 'Password@123' },
    });
    assert.equal(blockedLogin.status, 403);
    assert.equal(blockedLogin.data.code, 'ACCOUNT_BLOCKED');

    // Deactivate Subject Teacher -> existing token & new login both get 403 ACCOUNT_DEACTIVATED
    const deactRes = await api(`/api/teachers/${subjectTeacherId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'deactivated' },
    });
    assert.equal(deactRes.status, 200);
    assert.equal(deactRes.data.teacher.status, 'deactivated');

    const deactMe = await api('/api/auth/me', { token: subjectTeacherToken });
    assert.equal(deactMe.status, 403);
    assert.equal(deactMe.data.code, 'ACCOUNT_DEACTIVATED');

    const deactLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'subject@test.edu', password: 'Password@123' },
    });
    assert.equal(deactLogin.status, 403);
    assert.equal(deactLogin.data.code, 'ACCOUNT_DEACTIVATED');

    // Reactivate Subject Teacher
    const reactRes = await api(`/api/teachers/${subjectTeacherId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'active' },
    });
    assert.equal(reactRes.status, 200);

    const reactMe = await api('/api/auth/me', { token: subjectTeacherToken });
    assert.equal(reactMe.status, 200);
  });

  it('Strict Attendance RBAC and Admin Compliance Board', async () => {
    const testDate = '2026-12-04';

    // Subject teacher tries to access Grade 1 attendance -> 403 NOT_CLASS_TEACHER
    const subGet = await api(`/api/attendance?classId=${grade1Id}&date=${testDate}`, {
      token: subjectTeacherToken,
    });
    assert.equal(subGet.status, 403);
    assert.equal(subGet.data.code, 'NOT_CLASS_TEACHER');

    // Subject teacher tries to submit Grade 1 attendance -> 403 NOT_CLASS_TEACHER
    const subPost = await api('/api/attendance', {
      method: 'POST',
      token: subjectTeacherToken,
      body: {
        classId: grade1Id,
        date: testDate,
        entries: [{ studentId: grade1StudentIds[0], status: 'present' }],
      },
    });
    assert.equal(subPost.status, 403);
    assert.equal(subPost.data.code, 'NOT_CLASS_TEACHER');

    // Class Teacher of Grade 1 tries to submit Grade 2 attendance -> 403 NOT_CLASS_TEACHER
    const wrongClassPost = await api('/api/attendance', {
      method: 'POST',
      token: teacherAToken,
      body: {
        classId: grade2Id,
        date: testDate,
        entries: [{ studentId: grade1StudentIds[0], status: 'present' }],
      },
    });
    assert.equal(wrongClassPost.status, 403);
    assert.equal(wrongClassPost.data.code, 'NOT_CLASS_TEACHER');

    // Assigned Class Teacher of Grade 1 fetches & marks Grade 1 attendance -> 200
    const getG1 = await api(`/api/attendance?classId=${grade1Id}&date=${testDate}`, {
      token: teacherAToken,
    });
    assert.equal(getG1.status, 200);
    assert.equal(getG1.data.students.length, 2);
    assert.equal(getG1.data.record, null);

    const postG1 = await api('/api/attendance', {
      method: 'POST',
      token: teacherAToken,
      body: {
        classId: grade1Id,
        date: testDate,
        entries: [
          { studentId: grade1StudentIds[0], status: 'present', note: '' },
          { studentId: grade1StudentIds[1], status: 'late', note: 'Bus delayed' },
        ],
      },
    });
    assert.equal(postG1.status, 200);
    assert.equal(postG1.data.record.summary.total, 2);
    assert.equal(postG1.data.record.summary.present, 1);
    assert.equal(postG1.data.record.summary.late, 1);
    assert.equal(postG1.data.record.summary.absent, 0);

    // Admin compliance board shows Grade 1 submitted, Grade 2 pending, Grade 3 unassigned
    const comp = await api(`/api/attendance/compliance?schoolId=${schoolId}&date=${testDate}`, {
      token: adminToken,
    });
    assert.equal(comp.status, 200);
    assert.equal(comp.data.summary.totalClasses, 3);
    assert.equal(comp.data.summary.submittedCount, 1);
    assert.equal(comp.data.summary.pendingCount, 1);
    assert.equal(comp.data.summary.unassignedCount, 1);

    const byClassId = new Map(comp.data.classes.map((c) => [c.classId, c]));
    assert.equal(byClassId.get(grade1Id).status, 'submitted');
    assert.equal(byClassId.get(grade2Id).status, 'pending');
    assert.equal(byClassId.get(unassignedClassId).status, 'unassigned');

    // Attendance summary
    const summaryRes = await api(
      `/api/attendance/summary?schoolId=${schoolId}&from=${testDate}&to=${testDate}`,
      { token: adminToken }
    );
    assert.equal(summaryRes.status, 200);
    assert.equal(summaryRes.data.daily.length, 1);
    assert.equal(summaryRes.data.daily[0].total, 2);
  });

  it('Schedule Conflict Engine prevents cross-class teacher overlap & intra-class overlap and supports adjacent + move', async () => {
    // 1. Create slot for Teacher A in Grade 1 Monday 10:00-11:00 -> 201
    const slot1Res = await api('/api/schedules', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        classId: grade1Id,
        teacherId: teacherAId,
        subjectId: mathSubjectId,
        dayOfWeek: 0,
        startTime: '10:00',
        endTime: '11:00',
      },
    });
    assert.equal(slot1Res.status, 201);
    const slot1Id = slot1Res.data.slot._id;

    // 2. Try assigning Teacher A to Grade 2 Monday 10:00-11:00 -> 409 TEACHER_BUSY
    const exactOverlap = await api('/api/schedules', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        classId: grade2Id,
        teacherId: teacherAId,
        subjectId: mathSubjectId,
        dayOfWeek: 0,
        startTime: '10:00',
        endTime: '11:00',
      },
    });
    assert.equal(exactOverlap.status, 409);
    assert.equal(exactOverlap.data.code, 'TEACHER_BUSY');
    assert.equal(exactOverlap.data.conflict.slotId, slot1Id);

    // 3. Try assigning Teacher A to Grade 2 Monday 10:30-11:30 (partial overlap) -> 409 TEACHER_BUSY
    const partialOverlap = await api('/api/schedules', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        classId: grade2Id,
        teacherId: teacherAId,
        subjectId: mathSubjectId,
        dayOfWeek: 0,
        startTime: '10:30',
        endTime: '11:30',
      },
    });
    assert.equal(partialOverlap.status, 409);
    assert.equal(partialOverlap.data.code, 'TEACHER_BUSY');

    // 4. Try assigning Teacher B to Grade 1 Monday 10:00-11:00 -> 409 CLASS_OCCUPIED
    const classOverlap = await api('/api/schedules', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        classId: grade1Id,
        teacherId: teacherBId,
        subjectId: scienceSubjectId,
        dayOfWeek: 0,
        startTime: '10:00',
        endTime: '11:00',
      },
    });
    assert.equal(classOverlap.status, 409);
    assert.equal(classOverlap.data.code, 'CLASS_OCCUPIED');
    assert.equal(classOverlap.data.conflict.slotId, slot1Id);

    // 5. Assign Teacher A to Grade 2 Monday 11:00-12:00 (back-to-back adjacent) -> 201
    const adjacentRes = await api('/api/schedules', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        classId: grade2Id,
        teacherId: teacherAId,
        subjectId: mathSubjectId,
        dayOfWeek: 0,
        startTime: '11:00',
        endTime: '12:00',
      },
    });
    assert.equal(adjacentRes.status, 201);
    const slot2Id = adjacentRes.data.slot._id;

    // 6. Move slot2 to Monday 10:00-11:00 (conflicts with Teacher A in Grade 1) -> 409 TEACHER_BUSY
    const moveConflict = await api(`/api/schedules/${slot2Id}/move`, {
      method: 'PATCH',
      token: adminToken,
      body: {
        dayOfWeek: 0,
        startTime: '10:00',
        endTime: '11:00',
      },
    });
    assert.equal(moveConflict.status, 409);
    assert.equal(moveConflict.data.code, 'TEACHER_BUSY');

    // 7. Move slot2 to Tuesday 10:00-11:00 (open slot) -> 200
    const moveOk = await api(`/api/schedules/${slot2Id}/move`, {
      method: 'PATCH',
      token: adminToken,
      body: {
        dayOfWeek: 1,
        startTime: '10:00',
        endTime: '11:00',
      },
    });
    assert.equal(moveOk.status, 200);
    assert.equal(moveOk.data.slot.dayOfWeek, 1);
    assert.equal(moveOk.data.slot.startTime, '10:00');
    assert.equal(moveOk.data.slot.endTime, '11:00');

    // 8. Availability endpoint returns both slots populated
    const availRes = await api(`/api/schedules/availability?schoolId=${schoolId}`, {
      token: adminToken,
    });
    assert.equal(availRes.status, 200);
    assert.equal(availRes.data.slots.length, 2);

    // 9. Blocked teacher cannot be scheduled -> 409 TEACHER_INACTIVE
    await api(`/api/teachers/${subjectTeacherId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'blocked' },
    });
    const inactiveSched = await api('/api/schedules', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        classId: grade1Id,
        teacherId: subjectTeacherId,
        subjectId: mathSubjectId,
        dayOfWeek: 2,
        startTime: '09:00',
        endTime: '10:00',
      },
    });
    assert.equal(inactiveSched.status, 409);
    assert.equal(inactiveSched.data.code, 'TEACHER_INACTIVE');
    await api(`/api/teachers/${subjectTeacherId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'active' },
    });
  });

  it('CSV export endpoints return UTF-8 BOM text/csv with expected headers and rows', async () => {
    const bom = Buffer.from([0xef, 0xbb, 0xbf]);

    const schedExport = await api(`/api/schedules/export?schoolId=${schoolId}`, {
      token: adminToken,
    });
    assert.equal(schedExport.status, 200);
    assert.ok(schedExport.headers.get('content-type').includes('text/csv'));
    assert.ok(schedExport.rawBuffer.subarray(0, 3).equals(bom));
    assert.ok(schedExport.data.startsWith('\uFEFF'));
    assert.ok(schedExport.data.includes('Day,Start Time,End Time,Class,Section,Subject'));
    assert.ok(schedExport.data.includes('Teacher Alpha'));
    assert.ok(schedExport.data.includes('Mathematics'));

    const attExport = await api(`/api/attendance/export?schoolId=${schoolId}`, {
      token: adminToken,
    });
    assert.equal(attExport.status, 200);
    assert.ok(attExport.headers.get('content-type').includes('text/csv'));
    assert.ok(attExport.rawBuffer.subarray(0, 3).equals(bom));
    assert.ok(attExport.data.startsWith('\uFEFF'));
    assert.ok(attExport.data.includes('Date,Class,Section,Roll Number,Student Name,Status'));
    assert.ok(attExport.data.includes('Aarav One'));
    assert.ok(attExport.data.includes('Diya Two'));

    // Teacher A can export their own class attendance
    const teacherExportOk = await api(`/api/attendance/export?classId=${grade1Id}`, {
      token: teacherAToken,
    });
    assert.equal(teacherExportOk.status, 200);
    assert.ok(teacherExportOk.data.includes('Aarav One'));

    // Teacher B cannot export Grade 1 attendance -> 403
    const teacherExportDenied = await api(`/api/attendance/export?classId=${grade1Id}`, {
      token: teacherBToken,
    });
    assert.equal(teacherExportDenied.status, 403);
    assert.equal(teacherExportDenied.data.code, 'NOT_CLASS_TEACHER');
  });

  it('Auto-generates fast, conflict-free class and school-wide timetables respecting teacher availability', async () => {
    // Give Teacher A Mathematics and Teacher B Science so auto-generator has distinct specialists
    const sciRes = await api('/api/subjects', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        name: 'Physics',
        code: 'PHY-1',
        colorToken: 'teal',
        weeklyTargetPeriods: 4,
      },
    });
    assert.equal(sciRes.status, 201);
    const physicsId = sciRes.data.subject._id;

    await api(`/api/teachers/${teacherAId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { subjectIds: [mathSubjectId] },
    });
    await api(`/api/teachers/${teacherBId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { subjectIds: [physicsId] },
    });

    // Block Subject Teacher temporarily so auto-generator skips inactive teachers
    await api(`/api/teachers/${subjectTeacherId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'blocked' },
    });

    // 1. Class-scoped auto-generation in fill-empty mode (keeps existing slots and adds zero overlaps)
    const genClass = await api('/api/schedules/auto-generate', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        scope: 'class',
        classId: grade2Id,
        mode: 'fill-empty',
        dayPreset: 'mon-fri',
        strictSubjectMatch: true,
      },
    });
    assert.equal(genClass.status, 200);
    assert.ok(genClass.data.summary.generatedCount > 0);
    assert.ok(genClass.data.summary.durationMs < 500);

    // 2. Whole-school auto-generation in replace mode across all 3 classes
    const genSchool = await api('/api/schedules/auto-generate', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        scope: 'school',
        mode: 'replace',
        dayPreset: 'mon-sat',
        strictSubjectMatch: true,
      },
    });
    assert.equal(genSchool.status, 200);
    assert.equal(genSchool.data.summary.scope, 'school');
    assert.equal(genSchool.data.summary.classesScheduled, 3);
    assert.ok(genSchool.data.summary.generatedCount >= 20);
    assert.ok(genSchool.data.summary.durationMs < 500);

    // Verify mathematical zero-conflict invariant across ALL returned slots!
    const allSlots = genSchool.data.slots;
    for (let i = 0; i < allSlots.length; i += 1) {
      assert.notEqual(
        String(allSlots[i].teacherId._id),
        String(subjectTeacherId),
        'Blocked teacher must never be scheduled'
      );
      for (let j = i + 1; j < allSlots.length; j += 1) {
        if (allSlots[i].dayOfWeek !== allSlots[j].dayOfWeek) continue;
        const overlap =
          allSlots[i].startMin < allSlots[j].endMin &&
          allSlots[j].startMin < allSlots[i].endMin;
        if (!overlap) continue;
        assert.notEqual(
          String(allSlots[i].teacherId._id),
          String(allSlots[j].teacherId._id),
          'Teacher double-booked across overlapping slots!'
        );
        assert.notEqual(
          String(allSlots[i].classId._id),
          String(allSlots[j].classId._id),
          'Class double-booked across overlapping slots!'
        );
      }
    }

    // 3. Auto-generation with custom timing limits (10:00-13:30), 45-min periods, and 11:30-12:00 Lunch Break
    const genTimed = await api('/api/schedules/auto-generate', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        scope: 'school',
        mode: 'replace',
        dayPreset: 'mon-fri',
        strictSubjectMatch: true,
        startTime: '10:00',
        endTime: '13:30',
        slotMinutes: 45,
        breakEnabled: true,
        breakStartTime: '11:30',
        breakEndTime: '12:00',
        breakLabel: 'Lunch Break',
        saveTimingsToSchool: true,
      },
    });
    assert.equal(genTimed.status, 200);
    assert.equal(genTimed.data.summary.timings.periodsPerDay, 4);
    assert.equal(genTimed.data.school.workStartTime, '10:00');
    assert.equal(genTimed.data.school.workEndTime, '13:30');
    assert.equal(genTimed.data.school.defaultSlotMinutes, 45);
    assert.equal(genTimed.data.school.breakEnabled, true);
    assert.ok(genTimed.data.slots.length > 0);

    for (const s of genTimed.data.slots) {
      assert.equal(s.endMin - s.startMin, 45, 'Every slot must be 45 minutes');
      assert.ok(s.startMin >= 10 * 60 && s.endMin <= 13 * 60 + 30, 'Slot outside 10:00-13:30');
      const overlapsBreak = s.startMin < 12 * 60 && s.endMin > 11 * 60 + 30;
      assert.equal(overlapsBreak, false, 'Generated slot must never overlap 11:30-12:00 break');
    }
  });

  it('Student login, dedicated Student Dashboard API, unified Profile updates, and strict Student RBAC work cleanly', async () => {
    // 1. Fetch Grade 1 students to find Aarav's studentCode
    const studentsListRes = await api(`/api/students?schoolId=${schoolId}&classId=${grade1Id}`, {
      token: adminToken,
    });
    assert.equal(studentsListRes.status, 200);
    const aarav = studentsListRes.data.students.find((s) => s.fullName === 'Aarav One');
    assert.ok(aarav && aarav.studentCode);

    // 2. Student logs in with auto-issued studentCode + default password Student@123
    const stLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: aarav.studentCode, password: 'Student@123' },
    });
    assert.equal(stLogin.status, 200);
    assert.equal(stLogin.data.user.role, 'student');
    const stToken = stLogin.data.token;

    // 3. Dedicated student dashboard returns class, Class Teacher, timetable, and attendance history
    const dashRes = await api('/api/students/me/dashboard', { token: stToken });
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.data.student.fullName, 'Aarav One');
    assert.equal(dashRes.data.student.classId.classTeacherId.fullName, 'Teacher Alpha');
    assert.ok(Array.isArray(dashRes.data.classSchedule));
    assert.ok(dashRes.data.attendanceSummary.totalDays >= 1);
    assert.equal(dashRes.data.attendanceHistory[0].takenBy, 'Teacher Alpha');

    // 4. Student self-profile update works via PATCH /api/auth/profile
    const stProfilePatch = await api('/api/auth/profile', {
      method: 'PATCH',
      token: stToken,
      body: { guardianPhone: '+91 98000 99999' },
    });
    assert.equal(stProfilePatch.status, 200);
    assert.equal(stProfilePatch.data.user.guardianPhone, '+91 98000 99999');

    // 5. Staff self-profile update works for Teacher too
    const tchProfilePatch = await api('/api/auth/profile', {
      method: 'PATCH',
      token: teacherAToken,
      body: { phone: '+91 97000 12345', specialization: 'Algebra & Geometry' },
    });
    assert.equal(tchProfilePatch.status, 200);
    assert.equal(tchProfilePatch.data.user.phone, '+91 97000 12345');

    // 6. Strict RBAC: student CANNOT list all students or take attendance or hit admin endpoints -> 403
    const deniedStudents = await api('/api/students', { token: stToken });
    assert.equal(deniedStudents.status, 403);
    const deniedAttendance = await api(`/api/attendance?classId=${grade1Id}`, { token: stToken });
    assert.equal(deniedAttendance.status, 403);
    const deniedTeachers = await api('/api/teachers', { token: stToken });
    assert.equal(deniedTeachers.status, 403);
  });

  it('Verifies all 5 password change and admin reset flows (Admin, Teacher, Student self-change + Admin reset Teacher & Student)', async () => {
    // 1. Admin self-change password: wrong current password rejected with 400
    const badAdminChange = await api('/api/auth/profile', {
      method: 'PATCH',
      token: adminToken,
      body: { currentPassword: 'WrongPassword!', newPassword: 'AdminNew@123' },
    });
    assert.equal(badAdminChange.status, 400);
    assert.equal(badAdminChange.data.code, 'INVALID_CURRENT_PASSWORD');

    const okAdminChange = await api('/api/auth/profile', {
      method: 'PATCH',
      token: adminToken,
      body: { currentPassword: 'Admin@123', newPassword: 'AdminNew@123' },
    });
    assert.equal(okAdminChange.status, 200);

    const adminNewLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@test.edu', password: 'AdminNew@123' },
    });
    assert.equal(adminNewLogin.status, 200);
    adminToken = adminNewLogin.data.token;

    // Restore admin password back to Admin@123
    const restoreAdmin = await api('/api/auth/profile', {
      method: 'PATCH',
      token: adminToken,
      body: { currentPassword: 'AdminNew@123', newPassword: 'Admin@123' },
    });
    assert.equal(restoreAdmin.status, 200);

    // 2. Teacher self-change password + 3. Admin reset Teacher password
    const teachSelfChange = await api('/api/auth/profile', {
      method: 'PATCH',
      token: teacherBToken,
      body: { currentPassword: 'Password@123', newPassword: 'TeacherSelf@99' },
    });
    assert.equal(teachSelfChange.status, 200);

    const teachNewLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'beta@test.edu', password: 'TeacherSelf@99' },
    });
    assert.equal(teachNewLogin.status, 200);

    const adminResetTeacher = await api(`/api/teachers/${teacherBId}/reset-password`, {
      method: 'PATCH',
      token: adminToken,
      body: { password: 'Password@123' },
    });
    assert.equal(adminResetTeacher.status, 200);

    const teachRestoredLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'beta@test.edu', password: 'Password@123' },
    });
    assert.equal(teachRestoredLogin.status, 200);
    teacherBToken = teachRestoredLogin.data.token;

    // 4. Student self-change password + 5. Admin reset Student password
    const listRes = await api(`/api/students?schoolId=${schoolId}&classId=${grade1Id}`, {
      token: adminToken,
    });
    const aarav = listRes.data.students.find((s) => s.fullName === 'Aarav One');
    assert.ok(aarav?.studentCode);

    const stuInitLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: aarav.studentCode, password: 'Student@123' },
    });
    assert.equal(stuInitLogin.status, 200);
    const stuToken = stuInitLogin.data.token;

    const stuSelfChange = await api('/api/auth/profile', {
      method: 'PATCH',
      token: stuToken,
      body: { currentPassword: 'Student@123', newPassword: 'StudentSelf@88' },
    });
    assert.equal(stuSelfChange.status, 200);

    const stuNewLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: aarav.studentCode, password: 'StudentSelf@88' },
    });
    assert.equal(stuNewLogin.status, 200);

    const adminResetStu = await api(`/api/students/${aarav._id}/reset-password`, {
      method: 'PATCH',
      token: adminToken,
      body: { password: 'Student@123' },
    });
    assert.equal(adminResetStu.status, 200);

    const stuRestoredLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: aarav.studentCode, password: 'Student@123' },
    });
    assert.equal(stuRestoredLogin.status, 200);
  });

  it('Promotes students individually, in batches with roll-conflict resolution, graduates final-year students, and runs atomic top-down rollover', async () => {
    // Seed overlapping roll #01 in Grade 2-A & Grade 3-A plus extra Grade 1-A students
    const g2Existing = await api(`/api/students?schoolId=${schoolId}&classId=${grade2Id}`, {
      token: adminToken,
    });
    if (!g2Existing.data.students.some((s) => s.rollNumber === '01')) {
      const mk2 = await api('/api/students', {
        method: 'POST',
        token: adminToken,
        body: { schoolId, classId: grade2Id, rollNumber: '01', fullName: 'Nisha GradeTwo' },
      });
      assert.equal(mk2.status, 201);
    }

    const mk3Res = await api('/api/students', {
      method: 'POST',
      token: adminToken,
      body: { schoolId, classId: unassignedClassId, rollNumber: '01', fullName: 'Kabir Graduating' },
    });
    assert.equal(mk3Res.status, 201);
    const kabir = mk3Res.data.student;

    const mk1BatchA = await api('/api/students', {
      method: 'POST',
      token: adminToken,
      body: { schoolId, classId: grade1Id, rollNumber: '11', fullName: 'Batch Student One' },
    });
    assert.equal(mk1BatchA.status, 201);

    const mk1BatchB = await api('/api/students', {
      method: 'POST',
      token: adminToken,
      body: { schoolId, classId: grade1Id, rollNumber: '12', fullName: 'Batch Student Two' },
    });
    assert.equal(mk1BatchB.status, 201);

    const mkRetain = await api('/api/students', {
      method: 'POST',
      token: adminToken,
      body: { schoolId, classId: grade1Id, rollNumber: '13', fullName: 'Retained Student' },
    });
    assert.equal(mkRetain.status, 201);
    const retainedId = mkRetain.data.student._id;

    // Fetch Aarav One (Roll 01 in Grade 1-A, with recorded attendance)
    const g1List = await api(`/api/students?schoolId=${schoolId}&classId=${grade1Id}`, {
      token: adminToken,
    });
    const aarav = g1List.data.students.find((s) => s.fullName === 'Aarav One');
    assert.ok(aarav);

    // Non-admin must be blocked from promoting or running year rollover
    const teacherPromoteDenied = await api('/api/students/promote', {
      method: 'POST',
      token: teacherAToken,
      body: {
        schoolId,
        studentIds: [aarav._id],
        action: 'promote',
        targetClassId: grade2Id,
      },
    });
    assert.equal(teacherPromoteDenied.status, 403);

    // Promoting into own current class must return 400 SAME_CLASS_PROMOTION
    const sameClassErr = await api('/api/students/promote', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        studentIds: [aarav._id],
        action: 'promote',
        targetClassId: grade1Id,
      },
    });
    assert.equal(sameClassErr.status, 400);
    assert.equal(sameClassErr.data.code, 'SAME_CLASS_PROMOTION');

    // 1. Individual promotion of Aarav (Roll 01) into Grade 2-A (where Roll 01 already exists!)
    const indPromote = await api('/api/students/promote', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        studentIds: [aarav._id],
        action: 'promote',
        targetClassId: grade2Id,
        note: 'Mid-year promotion',
      },
    });
    assert.equal(indPromote.status, 200);
    assert.equal(indPromote.data.promotedCount, 1);
    assert.equal(indPromote.data.results[0].rollChanged, true);
    assert.notEqual(indPromote.data.results[0].toRollNumber, '01');

    // Verify historical attendance from Grade 1-A survived promotion + promotionHistory was logged
    const profileAfterInd = await api(`/api/students/${aarav._id}/profile`, { token: adminToken });
    assert.equal(profileAfterInd.status, 200);
    assert.equal(String(profileAfterInd.data.student.classId._id), String(grade2Id));
    assert.ok(profileAfterInd.data.attendanceSummary.totalDays >= 1);
    assert.equal(profileAfterInd.data.student.promotionHistory.length, 1);
    assert.equal(profileAfterInd.data.student.promotionHistory[0].fromClassName, 'Grade 1-A');
    assert.equal(profileAfterInd.data.student.promotionHistory[0].toClassName, 'Grade 2-A');

    // 2. Batch selection promote of 2 Grade 1-A students together to Grade 2-A
    const batchPromote = await api('/api/students/promote', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        studentIds: [mk1BatchA.data.student._id, mk1BatchB.data.student._id],
        action: 'promote',
        targetClassId: grade2Id,
        note: 'Batch promotion',
      },
    });
    assert.equal(batchPromote.status, 200);
    assert.equal(batchPromote.data.promotedCount, 2);

    // 3. Atomic top-down whole-school Academic Year Rollover:
    // Grade 3-A -> graduate, Grade 2-A -> Grade 3-A, Grade 1-A -> Grade 2-A (retaining retainedId)
    const rolloverRes = await api('/api/students/rollover', {
      method: 'POST',
      token: adminToken,
      body: {
        schoolId,
        mappings: [
          { fromClassId: unassignedClassId, action: 'graduate' },
          { fromClassId: grade2Id, action: 'promote', targetClassId: unassignedClassId },
          { fromClassId: grade1Id, action: 'promote', targetClassId: grade2Id },
        ],
        excludeStudentIds: [retainedId],
        advanceSession: true,
        note: 'Annual Exam Rollover 2027-28',
      },
    });
    assert.equal(rolloverRes.status, 200);
    assert.equal(rolloverRes.data.academicSession, '2027-28');
    assert.ok(rolloverRes.data.graduatedCount >= 1);
    assert.ok(rolloverRes.data.promotedCount >= 4);
    assert.equal(rolloverRes.data.retainedCount, 1);

    // Verify Kabir is graduated Alumni with null classId and blocked from active login
    const kabirProfile = await api(`/api/students/${kabir._id}/profile`, { token: adminToken });
    assert.equal(kabirProfile.status, 200);
    assert.equal(kabirProfile.data.student.status, 'graduated');
    assert.equal(kabirProfile.data.student.classId, null);
    assert.equal(kabirProfile.data.student.graduatedFromClass, 'Grade 3-A');
    assert.equal(kabirProfile.data.student.graduatedSession, '2027-28');

    const gradLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: kabir.studentCode, password: 'Student@123' },
    });
    assert.equal(gradLogin.status, 403);
    assert.equal(gradLogin.data.code, 'ACCOUNT_GRADUATED');

    // Verify Aarav moved exactly once (Grade 2-A -> Grade 3-A) without double-jumping
    const aaravAfterRollover = await api(`/api/students/${aarav._id}/profile`, { token: adminToken });
    assert.equal(aaravAfterRollover.status, 200);
    assert.equal(String(aaravAfterRollover.data.student.classId._id), String(unassignedClassId));
    assert.equal(aaravAfterRollover.data.student.promotionHistory.length, 2);

    // Verify retained student remained in Grade 1-A
    const retainedProfile = await api(`/api/students/${retainedId}/profile`, { token: adminToken });
    assert.equal(retainedProfile.status, 200);
    assert.equal(String(retainedProfile.data.student.classId._id), String(grade1Id));

    // Verify active class count excludes graduated students & School session updated to 2027-28
    const postClasses = await api(`/api/classes?schoolId=${schoolId}`, { token: adminToken });
    assert.equal(postClasses.status, 200);
    const g1After = postClasses.data.classes.find((c) => String(c._id) === String(grade1Id));
    assert.equal(g1After.studentCount, 1);
    assert.equal(g1After.academicYear, '2027-28');
  });
});
