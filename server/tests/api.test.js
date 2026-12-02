import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/gramschool_flow_test';
process.env.N8N_LESSON_WEBHOOK_URL = '';
process.env.N8N_ATTENDANCE_WEBHOOK_URL = '';

const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { env } = await import('../src/config/env.js');
const { app } = await import('../src/app.js');
const { seedDatabase } = await import('../src/seed/seed.js');
const { AttendanceRecord } = await import('../src/models/AttendanceRecord.js');
const { FeedbackEntry } = await import('../src/models/FeedbackEntry.js');
const { LessonPlan } = await import('../src/models/LessonPlan.js');
const { SyncLog } = await import('../src/models/SyncLog.js');

let server;
let baseUrl;
let teacherToken;
let headmasterToken;
let teacherUser;
let headmasterUser;
let classesList = [];
let studentsByClass = new Map();

async function apiRequest(path, { method = 'GET', token, headers = {}, body } = {}) {
  const reqHeaders = { ...headers };
  if (token) {
    reqHeaders.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  return { status: response.status, data };
}

describe('GramSchool Flow Backend API & Offline Sync Integration Tests', () => {
  before(async () => {
    await connectDB(env.MONGODB_URI);
    await mongoose.connection.db.dropDatabase();

    // Ensure indexes are built cleanly on the fresh test DB
    await Promise.all([
      AttendanceRecord.syncIndexes(),
      FeedbackEntry.syncIndexes(),
      LessonPlan.syncIndexes(),
      SyncLog.syncIndexes(),
    ]);

    await seedDatabase();

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.connection.db.dropDatabase();
    await disconnectDB();
  });

  it('GET /api/health returns connected MongoDB status', async () => {
    const res = await apiRequest('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.data.status, 'ok');
    assert.equal(res.data.db.connected, true);
  });

  it('POST /api/auth/login & PATCH /api/auth/language persist preferredLanguage', async () => {
    const loginTeacher = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { phone: '9876543210', password: 'Teacher@123' },
    });
    assert.equal(loginTeacher.status, 200);
    assert.ok(loginTeacher.data.token);
    assert.equal(loginTeacher.data.user.preferredLanguage, 'hi');
    assert.equal(loginTeacher.data.user.name, 'Sunita Devi');
    assert.equal(loginTeacher.data.user.passwordHash, undefined);
    teacherToken = loginTeacher.data.token;
    teacherUser = loginTeacher.data.user;

    const loginHeadmaster = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { phone: '9876543200', password: 'Headmaster@123' },
    });
    assert.equal(loginHeadmaster.status, 200);
    assert.equal(loginHeadmaster.data.user.role, 'headmaster');
    headmasterToken = loginHeadmaster.data.token;
    headmasterUser = loginHeadmaster.data.user;

    const langRes = await apiRequest('/api/auth/language', {
      method: 'PATCH',
      token: teacherToken,
      body: { preferredLanguage: 'en' },
    });
    assert.equal(langRes.status, 200);
    assert.equal(langRes.data.user.preferredLanguage, 'en');

    const meRes = await apiRequest('/api/auth/me', { token: teacherToken });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.user.preferredLanguage, 'en');

    // Restore Hindi preference
    const restoreRes = await apiRequest('/api/auth/language', {
      method: 'PATCH',
      token: teacherToken,
      body: { preferredLanguage: 'hi' },
    });
    assert.equal(restoreRes.status, 200);
    assert.equal(restoreRes.data.user.preferredLanguage, 'hi');
  });

  it('GET /api/sync/bootstrap hydrates workspace with classes and 24 students', async () => {
    const bootRes = await apiRequest('/api/sync/bootstrap', { token: teacherToken });
    assert.equal(bootRes.status, 200);
    assert.equal(bootRes.data.school.name.en, 'Prathmik Vidyalaya Rampur');
    assert.equal(bootRes.data.classes.length, 3);
    assert.equal(bootRes.data.students.length, 24);
    assert.ok(bootRes.data.serverTime);

    classesList = bootRes.data.classes;
    for (const st of bootRes.data.students) {
      const key = String(st.classId);
      if (!studentsByClass.has(key)) studentsByClass.set(key, []);
      studentsByClass.get(key).push(st);
    }
  });

  it('POST /api/lessons/generate returns 6-day bilingual (en + hi) fallback plan & enforces monotonic status', async () => {
    const multiGradeClass = classesList.find((c) => c.isMultiGrade && c.gradesCovered.includes(5));
    assert.ok(multiGradeClass);

    const genRes = await apiRequest('/api/lessons/generate', {
      method: 'POST',
      token: teacherToken,
      body: {
        classId: String(multiGradeClass._id),
        weekStartDate: '2026-12-07',
        subject: { en: 'Mathematics', hi: 'गणित' },
        curriculumUnit: { en: 'Multiplication & Measurement', hi: 'गुणा और मापन' },
        focusNotes: 'Use neem stick bundles and 1-meter knotted rope',
      },
    });

    assert.equal(genRes.status, 201);
    assert.equal(genRes.data.source, 'template');
    assert.equal(genRes.data.lesson.days.length, 6);
    for (const day of genRes.data.lesson.days) {
      assert.ok(day.dayName.en && day.dayName.hi);
      assert.ok(day.topic.en && day.topic.hi);
      assert.ok(day.teachingAids.en.length > 0 && day.teachingAids.hi.length > 0);
      assert.ok(day.multiGradeTip.en && day.multiGradeTip.hi);
    }

    const lessonId = String(genRes.data.lesson._id);

    // Advance scheduled -> completed
    const completeRes = await apiRequest(`/api/lessons/${lessonId}/status`, {
      method: 'PATCH',
      token: teacherToken,
      body: { status: 'completed' },
    });
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.data.lesson.status, 'completed');

    // Attempt monotonic regression completed -> draft (must reject with 409)
    const downgradeRes = await apiRequest(`/api/lessons/${lessonId}/status`, {
      method: 'PATCH',
      token: teacherToken,
      body: { status: 'draft' },
    });
    assert.equal(downgradeRes.status, 409);
    assert.equal(downgradeRes.data.monotonicPreserved, true);
    assert.equal(downgradeRes.data.currentStatus, 'completed');

    // Also test monotonic guard via /api/sync/batch
    const syncDowngradeRes = await apiRequest('/api/sync/batch', {
      method: 'POST',
      token: teacherToken,
      body: {
        deviceId: 'dev-tablet-01',
        mutations: [
          {
            clientMutationId: crypto.randomUUID(),
            entity: 'lessonStatus',
            deviceTimestamp: new Date().toISOString(),
            payload: { lessonPlanId: lessonId, status: 'draft' },
          },
        ],
      },
    });
    assert.equal(syncDowngradeRes.status, 200);
    assert.equal(syncDowngradeRes.data.results[0].status, 'conflict');

    const persistedLesson = await LessonPlan.findById(lessonId).lean();
    assert.equal(persistedLesson.status, 'completed');
  });

  it('POST /api/sync/batch enforces idempotency (accepted -> duplicate) & logs LWW conflicts', async () => {
    const targetClass = classesList[0];
    const classStudents = studentsByClass.get(String(targetClass._id));
    assert.ok(classStudents.length >= 2);

    const testDate = '2026-11-20';
    const mutationId1 = crypto.randomUUID();
    const mutationId2 = crypto.randomUUID();
    const mutationId3 = crypto.randomUUID();
    const feedbackMutationId = crypto.randomUUID();

    const t1 = '2026-11-20T09:30:00.000Z';
    const t2Newer = '2026-11-20T10:15:00.000Z';
    const t0Older = '2026-11-20T08:45:00.000Z';

    const entriesInitial = classStudents.map((st, idx) => ({
      studentId: String(st._id),
      status: idx === 0 ? 'absent' : 'present',
      note: '',
    }));

    // 1. First send -> accepted
    const firstBatch = await apiRequest('/api/sync/batch', {
      method: 'POST',
      token: teacherToken,
      body: {
        deviceId: 'dev-sunita-01',
        mutations: [
          {
            clientMutationId: mutationId1,
            entity: 'attendance',
            deviceTimestamp: t1,
            payload: {
              classId: String(targetClass._id),
              date: testDate,
              entries: entriesInitial,
            },
          },
          {
            clientMutationId: feedbackMutationId,
            entity: 'feedback',
            deviceTimestamp: t1,
            payload: {
              classId: String(targetClass._id),
              language: 'hi',
              engagementScore: 5,
              comprehensionLevel: 'high',
              notes: 'कंकड़ गतिविधि सफल रही',
              tags: ['pebbles'],
            },
          },
        ],
      },
    });
    assert.equal(firstBatch.status, 200);
    assert.equal(firstBatch.data.results[0].status, 'accepted');
    assert.equal(firstBatch.data.results[1].status, 'accepted');

    // 2. Retry exact same clientMutationIds -> duplicate, no duplicate rows created
    const retryBatch = await apiRequest('/api/sync/batch', {
      method: 'POST',
      token: teacherToken,
      body: {
        deviceId: 'dev-sunita-01',
        mutations: [
          {
            clientMutationId: mutationId1,
            entity: 'attendance',
            deviceTimestamp: t1,
            payload: {
              classId: String(targetClass._id),
              date: testDate,
              entries: entriesInitial,
            },
          },
          {
            clientMutationId: feedbackMutationId,
            entity: 'feedback',
            deviceTimestamp: t1,
            payload: {
              classId: String(targetClass._id),
              language: 'hi',
              engagementScore: 5,
              comprehensionLevel: 'high',
              notes: 'कंकड़ गतिविधि सफल रही',
              tags: ['pebbles'],
            },
          },
        ],
      },
    });
    assert.equal(retryBatch.status, 200);
    assert.equal(retryBatch.data.results[0].status, 'duplicate');
    assert.equal(retryBatch.data.results[1].status, 'duplicate');

    const attendanceCount = await AttendanceRecord.countDocuments({
      classId: targetClass._id,
      date: testDate,
    });
    assert.equal(attendanceCount, 1);

    const feedbackCount = await FeedbackEntry.countDocuments({
      clientMutationId: feedbackMutationId,
    });
    assert.equal(feedbackCount, 1);

    // 3. Concurrent write from second device with newer timestamp -> LWW wins + logs conflict
    const entriesUpdated = classStudents.map((st) => ({
      studentId: String(st._id),
      status: 'present',
      note: 'Corrected after assembly',
    }));

    const lwwBatch = await apiRequest('/api/sync/batch', {
      method: 'POST',
      token: headmasterToken,
      body: {
        deviceId: 'dev-headmaster-01',
        mutations: [
          {
            clientMutationId: mutationId2,
            entity: 'attendance',
            deviceTimestamp: t2Newer,
            payload: {
              classId: String(targetClass._id),
              date: testDate,
              entries: entriesUpdated,
            },
          },
        ],
      },
    });
    assert.equal(lwwBatch.status, 200);
    assert.equal(lwwBatch.data.results[0].status, 'accepted');
    assert.equal(lwwBatch.data.results[0].conflictLogged, true);

    // 4. Stale write with older timestamp -> rejected as conflict + logged
    const staleBatch = await apiRequest('/api/sync/batch', {
      method: 'POST',
      token: teacherToken,
      body: {
        deviceId: 'dev-sunita-02',
        mutations: [
          {
            clientMutationId: mutationId3,
            entity: 'attendance',
            deviceTimestamp: t0Older,
            payload: {
              classId: String(targetClass._id),
              date: testDate,
              entries: entriesInitial,
            },
          },
        ],
      },
    });
    assert.equal(staleBatch.status, 200);
    assert.equal(staleBatch.data.results[0].status, 'conflict');

    const pullRes = await apiRequest(
      `/api/sync/pull?since=${encodeURIComponent('2020-01-01T00:00:00.000Z')}`,
      { token: headmasterToken }
    );
    assert.equal(pullRes.status, 200);
    assert.ok(pullRes.data.syncConflicts.length >= 2);
  });

  it('GET /api/attendance/report detects >= 3 consecutive day chronic absentees', async () => {
    const reportRes = await apiRequest('/api/attendance/report?days=7', {
      token: headmasterToken,
    });
    assert.equal(reportRes.status, 200);
    assert.ok(reportRes.data.summary.totalRecords >= 15);
    assert.equal(reportRes.data.classBreakdown.length, 3);
    assert.ok(reportRes.data.chronicAbsentees.length >= 2);

    const names = reportRes.data.chronicAbsentees.map((a) => a.studentName);
    assert.ok(names.includes('Priya Maurya'));
    assert.ok(names.includes('Rohan Yadav'));
    for (const absentee of reportRes.data.chronicAbsentees) {
      assert.ok(absentee.consecutiveAbsentDays >= 3);
    }

    const n8nReportRes = await apiRequest('/api/attendance/report?days=7', {
      headers: { 'x-n8n-secret': env.N8N_WEBHOOK_SECRET },
    });
    assert.equal(n8nReportRes.status, 200);
    assert.ok(n8nReportRes.data.chronicAbsentees.length >= 2);
  });

  it('n8n webhooks reject missing/invalid x-n8n-secret (401) and accept valid secret (200)', async () => {
    const targetClass = classesList[0];

    const rejectedNoHeader = await apiRequest('/api/webhooks/n8n/reminder-log', {
      method: 'POST',
      body: {
        schoolId: String(teacherUser.schoolId),
        teacherId: String(teacherUser._id),
        message: { en: 'Test reminder', hi: 'परीक्षण अनुस्मारक' },
      },
    });
    assert.equal(rejectedNoHeader.status, 401);

    const rejectedBadSecret = await apiRequest('/api/webhooks/n8n/reminder-log', {
      method: 'POST',
      headers: { 'x-n8n-secret': 'wrong-secret' },
      body: {
        schoolId: String(teacherUser.schoolId),
        teacherId: String(teacherUser._id),
        message: { en: 'Test reminder', hi: 'परीक्षण अनुस्मारक' },
      },
    });
    assert.equal(rejectedBadSecret.status, 401);

    const acceptedReminder = await apiRequest('/api/webhooks/n8n/reminder-log', {
      method: 'POST',
      headers: { 'x-n8n-secret': env.N8N_WEBHOOK_SECRET },
      body: {
        schoolId: String(teacherUser.schoolId),
        teacherId: String(teacherUser._id),
        classId: String(targetClass._id),
        type: 'feedback',
        channel: 'in_app',
        language: 'hi',
        message: {
          en: 'Please submit feedback for today.',
          hi: 'कृपया आज का कक्षा फ़ीडबैक दर्ज करें।',
        },
        n8nExecutionId: 'exec-test-001',
      },
    });
    assert.equal(acceptedReminder.status, 200);
    assert.ok(acceptedReminder.data.notification._id);

    const pendingRes = await apiRequest('/api/feedback/pending', {
      headers: { 'x-n8n-secret': env.N8N_WEBHOOK_SECRET },
    });
    assert.equal(pendingRes.status, 200);
    assert.ok(Array.isArray(pendingRes.data.pending));
    assert.ok(pendingRes.data.pending.length >= 1);

    const notifList = await apiRequest('/api/notifications', { token: teacherToken });
    assert.equal(notifList.status, 200);
    assert.ok(notifList.data.notifications.length >= 1);

    const ackRes = await apiRequest(
      `/api/notifications/${acceptedReminder.data.notification._id}/ack`,
      {
        method: 'PATCH',
        token: teacherToken,
      }
    );
    assert.equal(ackRes.status, 200);
    assert.equal(ackRes.data.notification.status, 'acknowledged');

    const reportWebhook = await apiRequest('/api/webhooks/n8n/attendance-report', {
      method: 'POST',
      headers: { 'x-n8n-secret': env.N8N_WEBHOOK_SECRET },
      body: {
        schoolId: String(headmasterUser.schoolId),
        digest: {
          en: 'Weekly attendance rate was 94%.',
          hi: 'साप्ताहिक उपस्थिति दर 94% रही।',
        },
        chronicAbsentees: [],
        n8nExecutionId: 'exec-test-002',
      },
    });
    assert.equal(reportWebhook.status, 200);
    assert.ok(reportWebhook.data.notification._id);

    const lessonReadyWebhook = await apiRequest('/api/webhooks/n8n/lesson-ready', {
      method: 'POST',
      headers: { 'x-n8n-secret': env.N8N_WEBHOOK_SECRET },
      body: {
        schoolId: String(teacherUser.schoolId),
        classId: String(targetClass._id),
        teacherId: String(teacherUser._id),
        weekStartDate: '2026-12-14',
        subject: { en: 'Science', hi: 'विज्ञान' },
        days: [
          {
            dayIndex: 1,
            dayName: { en: 'Monday', hi: 'सोमवार' },
            topic: { en: 'Water Cycle', hi: 'जल चक्र' },
            objectives: { en: ['Observe evaporation'], hi: ['वाष्पीकरण समझना'] },
            activities: { en: ['Bowl in sunlight'], hi: ['धूप में कटोरी प्रयोग'] },
            teachingAids: { en: ['Steel bowl', 'Water'], hi: ['कटोरी', 'पानी'] },
          },
        ],
        n8nExecutionId: 'exec-test-003',
      },
    });
    assert.equal(lessonReadyWebhook.status, 200);
    assert.equal(lessonReadyWebhook.data.lesson.generatedBy, 'n8n-agent');
    assert.ok(lessonReadyWebhook.data.notification._id);
  });

  it('Master data, direct attendance, feedback, lessons list, and registration endpoints comply with API contracts', async () => {
    const unauthRes = await apiRequest('/api/classes');
    assert.equal(unauthRes.status, 401);

    const registerRes = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Pooja Sharma',
        phone: '9876543999',
        password: 'Password@123',
        preferredLanguage: 'hi',
      },
    });
    assert.equal(registerRes.status, 201);
    assert.ok(registerRes.data.token);
    assert.equal(registerRes.data.user.role, 'teacher');

    const newClassRes = await apiRequest('/api/classes', {
      method: 'POST',
      token: headmasterToken,
      body: {
        name: { en: 'Grade 6 Bridge', hi: 'कक्षा 6 सेतु' },
        grade: 6,
        isMultiGrade: false,
        subjects: [{ en: 'Science', hi: 'विज्ञान' }],
      },
    });
    assert.equal(newClassRes.status, 201);
    const createdClassId = String(newClassRes.data.class._id);

    const classesGet = await apiRequest('/api/classes', { token: teacherToken });
    assert.equal(classesGet.status, 200);
    assert.ok(classesGet.data.classes.some((c) => String(c._id) === createdClassId));

    const newStudentRes = await apiRequest('/api/students', {
      method: 'POST',
      token: teacherToken,
      body: {
        classId: createdClassId,
        rollNo: 1,
        name: 'Mohit Kumar',
        guardianName: 'Suresh Kumar',
        guardianPhone: '9415099999',
        preferredLanguage: 'hi',
      },
    });
    assert.equal(newStudentRes.status, 201);
    const createdStudentId = String(newStudentRes.data.student._id);

    const studentsGet = await apiRequest(`/api/students?classId=${createdClassId}`, {
      token: teacherToken,
    });
    assert.equal(studentsGet.status, 200);
    assert.equal(studentsGet.data.students.length, 1);

    const directAttPost = await apiRequest('/api/attendance', {
      method: 'POST',
      token: teacherToken,
      body: {
        classId: createdClassId,
        date: '2026-12-01',
        entries: [{ studentId: createdStudentId, status: 'present', note: '' }],
      },
    });
    assert.equal(directAttPost.status, 200);
    assert.equal(directAttPost.data.record.summary.present, 1);

    const directAttGet = await apiRequest(
      `/api/attendance?classId=${createdClassId}&date=2026-12-01`,
      { token: teacherToken }
    );
    assert.equal(directAttGet.status, 200);
    assert.equal(directAttGet.data.record.summary.total, 1);

    const lessonsGet = await apiRequest('/api/lessons', { token: teacherToken });
    assert.equal(lessonsGet.status, 200);
    assert.ok(lessonsGet.data.lessons.length >= 4);

    const feedbackPost = await apiRequest('/api/feedback', {
      method: 'POST',
      token: teacherToken,
      body: {
        classId: createdClassId,
        studentId: createdStudentId,
        language: 'en',
        engagementScore: 4,
        comprehensionLevel: 'high',
        notes: 'Engaged well during bridge orientation.',
        tags: ['bridge'],
      },
    });
    assert.equal(feedbackPost.status, 201);

    const feedbackGet = await apiRequest(`/api/feedback?classId=${createdClassId}`, {
      token: teacherToken,
    });
    assert.equal(feedbackGet.status, 200);
    assert.equal(feedbackGet.data.feedback.length, 1);
  });

  it('Admin RBAC, overview, staff management, and school profile endpoints work cleanly', async () => {
    const teacherBlocked = await apiRequest('/api/admin/overview', { token: teacherToken });
    assert.equal(teacherBlocked.status, 403);

    const adminLogin = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { phone: '9876543299', password: 'Admin@123' },
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.user.role, 'admin');
    const adminToken = adminLogin.data.token;

    const overviewRes = await apiRequest('/api/admin/overview', { token: adminToken });
    assert.equal(overviewRes.status, 200);
    assert.ok(overviewRes.data.stats.usersCount >= 4);
    assert.ok(overviewRes.data.stats.classesCount >= 3);
    assert.ok(Array.isArray(overviewRes.data.recentSyncLogs));

    const createStaffRes = await apiRequest('/api/admin/users', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Meena Kumari',
        phone: '9876543888',
        password: 'Teacher@123',
        role: 'teacher',
        preferredLanguage: 'hi',
      },
    });
    assert.equal(createStaffRes.status, 201);
    const createdStaffId = String(createStaffRes.data.user._id);

    const deactivateRes = await apiRequest(`/api/admin/users/${createdStaffId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(deactivateRes.status, 200);
    assert.equal(deactivateRes.data.user.isActive, false);

    const updateSchoolRes = await apiRequest('/api/admin/school', {
      method: 'PATCH',
      token: adminToken,
      body: { block: 'Masauli Block', academicYear: '2026-27' },
    });
    assert.equal(updateSchoolRes.status, 200);
    assert.equal(updateSchoolRes.data.school.block, 'Masauli Block');
  });
});
