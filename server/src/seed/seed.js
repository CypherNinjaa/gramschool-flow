import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { ClassRoom } from '../models/ClassRoom.js';
import { FeedbackEntry } from '../models/FeedbackEntry.js';
import { LessonPlan } from '../models/LessonPlan.js';
import { ReminderLog } from '../models/ReminderLog.js';
import { School } from '../models/School.js';
import { Student } from '../models/Student.js';
import { SyncLog } from '../models/SyncLog.js';
import { User } from '../models/User.js';
import {
  createHeadmasterAbsenteeAlerts,
  detectChronicAbsentees,
} from '../services/absenteeismDetector.js';
import { generateFallbackLessonPlan } from '../services/lessonFallbackGenerator.js';
import { summarizeAttendanceEntries } from '../services/syncService.js';
import { getCurrentWeekStartIst, shiftIstDate, toIstDateString } from '../utils/dateHelpers.js';

const DEMO_UDISE = '09480104201';
const DEMO_PHONES = ['9876543210', '9876543211', '9876543200', '9876543299'];

/**
 * Idempotently seed realistic rural Uttar Pradesh school demo data into MongoDB.
 */
export async function seedDatabase() {
  const existingSchool = await School.findOne({ udiseCode: DEMO_UDISE }).lean();
  if (existingSchool) {
    const sId = existingSchool._id;
    await Promise.all([
      AttendanceRecord.deleteMany({ schoolId: sId }),
      FeedbackEntry.deleteMany({ schoolId: sId }),
      LessonPlan.deleteMany({ schoolId: sId }),
      ReminderLog.deleteMany({ schoolId: sId }),
      SyncLog.deleteMany({ schoolId: sId }),
      Student.deleteMany({ schoolId: sId }),
      ClassRoom.deleteMany({ schoolId: sId }),
      User.deleteMany({ $or: [{ schoolId: sId }, { phone: { $in: DEMO_PHONES } }] }),
    ]);
    await School.deleteOne({ _id: sId });
  } else {
    await User.deleteMany({ phone: { $in: DEMO_PHONES } });
  }

  // 1. Create School
  const school = await School.create({
    name: {
      en: 'Prathmik Vidyalaya Rampur',
      hi: 'प्राथमिक विद्यालय रामपुर',
    },
    udiseCode: DEMO_UDISE,
    village: 'Rampur',
    block: 'Masauli',
    district: 'Barabanki',
    state: 'Uttar Pradesh',
    academicYear: '2026-27',
  });

  // 2. Create 4 Users (2 teachers, 1 headmaster, 1 admin)
  const [teacherPasswordHash, headmasterPasswordHash, adminPasswordHash] = await Promise.all([
    bcrypt.hash('Teacher@123', 10),
    bcrypt.hash('Headmaster@123', 10),
    bcrypt.hash('Admin@123', 10),
  ]);

  const [sunita, rajesh, mahendra] = await User.create([
    {
      schoolId: school._id,
      name: 'Sunita Devi',
      phone: '9876543210',
      passwordHash: teacherPasswordHash,
      role: 'teacher',
      preferredLanguage: 'hi',
      telegramChatId: '',
    },
    {
      schoolId: school._id,
      name: 'Rajesh Verma',
      phone: '9876543211',
      passwordHash: teacherPasswordHash,
      role: 'teacher',
      preferredLanguage: 'en',
      telegramChatId: '',
    },
    {
      schoolId: school._id,
      name: 'Dr. Mahendra Singh',
      phone: '9876543200',
      passwordHash: headmasterPasswordHash,
      role: 'headmaster',
      preferredLanguage: 'hi',
      telegramChatId: '',
    },
    {
      schoolId: school._id,
      name: 'Anjali Sharma',
      phone: '9876543299',
      passwordHash: adminPasswordHash,
      role: 'admin',
      preferredLanguage: 'en',
      telegramChatId: '',
    },
  ]);

  // 3. Create 3 Classes (including Grades 4-5 Combined multi-grade)
  const [class12, class3, class45] = await ClassRoom.create([
    {
      schoolId: school._id,
      name: {
        en: 'Grades 1–2 Combined',
        hi: 'कक्षा 1–2 संयुक्त',
      },
      grade: 1,
      isMultiGrade: true,
      gradesCovered: [1, 2],
      subjects: [
        { en: 'Hindi', hi: 'हिन्दी' },
        { en: 'Mathematics', hi: 'गणित' },
        { en: 'English', hi: 'अंग्रेज़ी' },
      ],
      primaryTeacherId: sunita._id,
    },
    {
      schoolId: school._id,
      name: {
        en: 'Grade 3',
        hi: 'कक्षा 3',
      },
      grade: 3,
      isMultiGrade: false,
      gradesCovered: [3],
      subjects: [
        { en: 'EVS', hi: 'पर्यावरण अध्ययन' },
        { en: 'Mathematics', hi: 'गणित' },
        { en: 'Hindi', hi: 'हिन्दी' },
      ],
      primaryTeacherId: rajesh._id,
    },
    {
      schoolId: school._id,
      name: {
        en: 'Grades 4–5 Combined',
        hi: 'कक्षा 4–5 संयुक्त',
      },
      grade: 4,
      isMultiGrade: true,
      gradesCovered: [4, 5],
      subjects: [
        { en: 'Mathematics', hi: 'गणित' },
        { en: 'Science', hi: 'विज्ञान' },
        { en: 'Hindi', hi: 'हिन्दी' },
        { en: 'English', hi: 'अंग्रेज़ी' },
      ],
      primaryTeacherId: sunita._id,
    },
  ]);

  sunita.assignedClassIds = [class12._id, class45._id];
  rajesh.assignedClassIds = [class3._id];
  mahendra.assignedClassIds = [class12._id, class3._id, class45._id];
  await Promise.all([sunita.save(), rajesh.save(), mahendra.save()]);

  // 4. Create 24 Realistic Rural Students (8 per class)
  const studentSeedRows = [
    // Class 1-2 Combined (8 students)
    { classId: class12._id, grade: 1, rollNo: 1, name: 'Aarav Patel', guardianName: 'Ramesh Patel', guardianPhone: '9415011201', preferredLanguage: 'hi' },
    { classId: class12._id, grade: 1, rollNo: 2, name: 'Kavya Kumari', guardianName: 'Suresh Prasad', guardianPhone: '9415011202', preferredLanguage: 'hi' },
    { classId: class12._id, grade: 1, rollNo: 3, name: 'Anshul Verma', guardianName: 'Dinesh Verma', guardianPhone: '9415011203', preferredLanguage: 'hi' },
    { classId: class12._id, grade: 1, rollNo: 4, name: 'Gudiya Devi', guardianName: 'Mohan Lal', guardianPhone: '9415011204', preferredLanguage: 'hi' },
    { classId: class12._id, grade: 2, rollNo: 5, name: 'Shivam Nishad', guardianName: 'Brijesh Nishad', guardianPhone: '9415011205', preferredLanguage: 'hi' },
    { classId: class12._id, grade: 2, rollNo: 6, name: 'Neha Gautam', guardianName: 'Ramu Gautam', guardianPhone: '9415011206', preferredLanguage: 'hi' },
    { classId: class12._id, grade: 2, rollNo: 7, name: 'Vivek Kumar', guardianName: 'Harish Kumar', guardianPhone: '9415011207', preferredLanguage: 'en' },
    { classId: class12._id, grade: 2, rollNo: 8, name: 'Pooja Rawat', guardianName: 'Prem Rawat', guardianPhone: '9415011208', preferredLanguage: 'hi' },

    // Class 3 (8 students)
    { classId: class3._id, grade: 3, rollNo: 1, name: 'Aditya Tiwari', guardianName: 'Kamlesh Tiwari', guardianPhone: '9415022301', preferredLanguage: 'hi' },
    { classId: class3._id, grade: 3, rollNo: 2, name: 'Khushi Chauhan', guardianName: 'Rajpal Chauhan', guardianPhone: '9415022302', preferredLanguage: 'hi' },
    { classId: class3._id, grade: 3, rollNo: 3, name: 'Satyam Pal', guardianName: 'Jagdish Pal', guardianPhone: '9415022303', preferredLanguage: 'hi' },
    { classId: class3._id, grade: 3, rollNo: 4, name: 'Muskan Bano', guardianName: 'Salim Ansari', guardianPhone: '9415022304', preferredLanguage: 'hi' },
    { classId: class3._id, grade: 3, rollNo: 5, name: 'Priya Maurya', guardianName: 'Santosh Maurya', guardianPhone: '9415022305', preferredLanguage: 'hi' }, // Chronic absentee #1 (4 days)
    { classId: class3._id, grade: 3, rollNo: 6, name: 'Deepak Kashyap', guardianName: 'Ashok Kashyap', guardianPhone: '9415022306', preferredLanguage: 'en' },
    { classId: class3._id, grade: 3, rollNo: 7, name: 'Roshni Devi', guardianName: 'Vinod Kumar', guardianPhone: '9415022307', preferredLanguage: 'hi' },
    { classId: class3._id, grade: 3, rollNo: 8, name: 'Arjun Shukla', guardianName: 'Manoj Shukla', guardianPhone: '9415022308', preferredLanguage: 'hi' },

    // Class 4-5 Combined (8 students)
    { classId: class45._id, grade: 4, rollNo: 1, name: 'Ananya Mishra', guardianName: 'Pankaj Mishra', guardianPhone: '9415033401', preferredLanguage: 'hi' },
    { classId: class45._id, grade: 4, rollNo: 2, name: 'Karan Lodhi', guardianName: 'Raju Lodhi', guardianPhone: '9415033402', preferredLanguage: 'hi' },
    { classId: class45._id, grade: 4, rollNo: 3, name: 'Rohan Yadav', guardianName: 'Ramsevak Yadav', guardianPhone: '9415033403', preferredLanguage: 'hi' }, // Chronic absentee #2 (3 days)
    { classId: class45._id, grade: 4, rollNo: 4, name: 'Suman Kori', guardianName: 'Bhagwan Das', guardianPhone: '9415033404', preferredLanguage: 'hi' },
    { classId: class45._id, grade: 5, rollNo: 5, name: 'Nikhil Srivastava', guardianName: 'Alok Srivastava', guardianPhone: '9415033405', preferredLanguage: 'en' },
    { classId: class45._id, grade: 5, rollNo: 6, name: 'Meera Awasthi', guardianName: 'Omprakash Awasthi', guardianPhone: '9415033406', preferredLanguage: 'hi' },
    { classId: class45._id, grade: 5, rollNo: 7, name: 'Suraj Kanaujia', guardianName: 'Mahesh Kanaujia', guardianPhone: '9415033407', preferredLanguage: 'hi' },
    { classId: class45._id, grade: 5, rollNo: 8, name: 'Lakshmi Bharti', guardianName: 'Shyamlal Bharti', guardianPhone: '9415033408', preferredLanguage: 'hi' },
  ];

  const students = await Student.create(
    studentSeedRows.map((row) => ({
      schoolId: school._id,
      ...row,
    }))
  );

  const studentsByClass = {
    [String(class12._id)]: students.filter((s) => String(s.classId) === String(class12._id)),
    [String(class3._id)]: students.filter((s) => String(s.classId) === String(class3._id)),
    [String(class45._id)]: students.filter((s) => String(s.classId) === String(class45._id)),
  };

  // 5. Create Weekly Bilingual Lesson Plans
  const weekStartDate = getCurrentWeekStartIst();

  const planMath45 = generateFallbackLessonPlan({
    classRoom: class45,
    weekStartDate,
    subject: { en: 'Mathematics', hi: 'गणित' },
    curriculumUnit: { en: 'Fractions & Place Value', hi: 'भिन्न और स्थानीय मान' },
    focusNotes: 'Use roti/paper strips and 10-stick bundles for Grade 4 & 5 differentiation',
  });

  const planHindi12 = generateFallbackLessonPlan({
    classRoom: class12,
    weekStartDate,
    subject: { en: 'Hindi', hi: 'हिन्दी' },
    curriculumUnit: { en: 'Matra Gyan & Village Stories', hi: 'मात्रा ज्ञान और गाँव की कहानियाँ' },
    focusNotes: 'Sand-tray writing for Grade 1, word cards for Grade 2',
  });

  const planEvs3 = generateFallbackLessonPlan({
    classRoom: class3,
    weekStartDate,
    subject: { en: 'EVS', hi: 'पर्यावरण अध्ययन' },
    curriculumUnit: { en: 'Clean Water & Local Plants', hi: 'स्वच्छ जल और स्थानीय पौधे' },
    focusNotes: 'Hands-on leaf flashcards and handwashing drill',
  });

  const planScience45 = generateFallbackLessonPlan({
    classRoom: class45,
    weekStartDate,
    subject: { en: 'Science', hi: 'विज्ञान' },
    curriculumUnit: { en: 'Water Filtration & Parts of a Plant', hi: 'जल छनन और पौधे के भाग' },
  });

  const [lessonMath45, lessonHindi12, lessonEvs3, lessonScience45] = await LessonPlan.create([
    {
      schoolId: school._id,
      classId: class45._id,
      teacherId: sunita._id,
      ...planMath45,
      status: 'in_progress',
    },
    {
      schoolId: school._id,
      classId: class12._id,
      teacherId: sunita._id,
      ...planHindi12,
      status: 'completed',
      completedAt: new Date(),
    },
    {
      schoolId: school._id,
      classId: class3._id,
      teacherId: rajesh._id,
      ...planEvs3,
      status: 'scheduled',
    },
    {
      schoolId: school._id,
      classId: class45._id,
      teacherId: sunita._id,
      ...planScience45,
      status: 'scheduled',
    },
  ]);

  // 6. Create 5 Days of Historical Attendance (including 2 chronic absentees >= 3 consecutive days)
  const last5Dates = [-4, -3, -2, -1, 0].map((offset) => shiftIstDate(offset));
  const attendanceDocsToCreate = [];

  for (let dayIdx = 0; dayIdx < last5Dates.length; dayIdx += 1) {
    const dateStr = last5Dates[dayIdx];
    const deviceTs = new Date(`${dateStr}T09:15:00+05:30`);

    // Class 1-2 Combined
    const entries12 = studentsByClass[String(class12._id)].map((st, idx) => {
      let status = 'present';
      if (dayIdx === 1 && idx === 3) status = 'absent';
      if (dayIdx === 3 && idx === 6) status = 'late';
      return { studentId: st._id, status, note: '' };
    });
    attendanceDocsToCreate.push({
      schoolId: school._id,
      classId: class12._id,
      markedBy: sunita._id,
      date: dateStr,
      entries: entries12,
      summary: summarizeAttendanceEntries(entries12),
      deviceTimestamp: deviceTs,
      syncedAt: deviceTs,
    });

    // Class 3 — Priya Maurya (rollNo 5, idx 4) absent on last 4 consecutive days (dayIdx 1,2,3,4)
    const entries3 = studentsByClass[String(class3._id)].map((st, idx) => {
      let status = 'present';
      let note = '';
      if (idx === 4 && dayIdx >= 1) {
        status = 'absent';
        note = 'Fever / बुखार के कारण अनुपस्थित';
      } else if (dayIdx === 0 && idx === 2) {
        status = 'half_day';
      } else if (dayIdx === 2 && idx === 7) {
        status = 'late';
      }
      return { studentId: st._id, status, note };
    });
    attendanceDocsToCreate.push({
      schoolId: school._id,
      classId: class3._id,
      markedBy: rajesh._id,
      date: dateStr,
      entries: entries3,
      summary: summarizeAttendanceEntries(entries3),
      deviceTimestamp: deviceTs,
      syncedAt: deviceTs,
    });

    // Class 4-5 Combined — Rohan Yadav (rollNo 3, idx 2) absent on last 3 consecutive days (dayIdx 2,3,4)
    const entries45 = studentsByClass[String(class45._id)].map((st, idx) => {
      let status = 'present';
      let note = '';
      if (idx === 2 && dayIdx >= 2) {
        status = 'absent';
        note = 'Helping family during harvest / फसल कटाई में घर पर';
      } else if (dayIdx === 1 && idx === 5) {
        status = 'absent';
      } else if (dayIdx === 4 && idx === 0) {
        status = 'late';
      }
      return { studentId: st._id, status, note };
    });
    attendanceDocsToCreate.push({
      schoolId: school._id,
      classId: class45._id,
      markedBy: sunita._id,
      date: dateStr,
      entries: entries45,
      summary: summarizeAttendanceEntries(entries45),
      deviceTimestamp: deviceTs,
      syncedAt: deviceTs,
    });
  }

  await AttendanceRecord.create(attendanceDocsToCreate);

  // 7. Create Sample Feedback Entries (leaving lessonEvs3 & lessonScience45 pending!)
  await FeedbackEntry.create([
    {
      schoolId: school._id,
      classId: class12._id,
      lessonPlanId: lessonHindi12._id,
      teacherId: sunita._id,
      language: 'hi',
      engagementScore: 5,
      comprehensionLevel: 'high',
      notes: 'रेत की थाली और पत्तों के कार्ड से कक्षा 1 के बच्चों ने आ और इ की मात्रा बहुत जल्दी सीखी।',
      tags: ['sand-tray', 'matra', 'high-engagement'],
      submittedAt: new Date(Date.now() - 18 * 60 * 60 * 1000),
    },
    {
      schoolId: school._id,
      classId: class45._id,
      lessonPlanId: lessonMath45._id,
      teacherId: sunita._id,
      language: 'hi',
      engagementScore: 4,
      comprehensionLevel: 'medium',
      notes: 'कागज़ की पट्टियों से भिन्न समझाना बहुत प्रभावी रहा; कक्षा 4 के 3 छात्रों को कल अतिरिक्त अभ्यास कराया जाएगा।',
      tags: ['fractions', 'multi-grade', 'remedial-needed'],
      submittedAt: new Date(Date.now() - 6 * 60 * 60 * 1000),
    },
    {
      schoolId: school._id,
      classId: class45._id,
      studentId: studentsByClass[String(class45._id)][0]._id,
      lessonPlanId: lessonMath45._id,
      teacherId: sunita._id,
      language: 'en',
      engagementScore: 5,
      comprehensionLevel: 'high',
      notes: 'Ananya helped peer-mentor Grade 4 students during the village market pebble activity.',
      tags: ['peer-learning', 'leadership'],
      submittedAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
    },
  ]);

  // 8. Detect Chronic Absentees & Populate Sample In-App Reminder Inbox Items
  const todayStr = toIstDateString();
  const chronicAbsentees = await detectChronicAbsentees({ schoolId: school._id });
  const absenteeAlerts = await createHeadmasterAbsenteeAlerts({
    schoolId: school._id,
    chronicAbsentees,
    triggerDate: todayStr,
  });

  await ReminderLog.create([
    {
      schoolId: school._id,
      teacherId: sunita._id,
      classId: class45._id,
      type: 'feedback',
      channel: 'in_app',
      language: 'hi',
      title: {
        en: 'Pending Science Lesson Feedback',
        hi: 'विज्ञान पाठ का फ़ीडबैक लंबित है',
      },
      message: {
        en: `Please submit quick classroom feedback for Grades 4–5 Combined Science (${weekStartDate}).`,
        hi: `कृपया कक्षा 4–5 संयुक्त विज्ञान (${weekStartDate}) के लिए त्वरित कक्षा फ़ीडबैक दर्ज करें।`,
      },
      status: 'sent',
      metadata: { lessonPlanId: lessonScience45._id, weekStartDate },
      sentAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    },
    {
      schoolId: school._id,
      teacherId: rajesh._id,
      classId: class3._id,
      type: 'feedback',
      channel: 'in_app',
      language: 'en',
      title: {
        en: 'EVS Class Feedback Reminder',
        hi: 'पर्यावरण अध्ययन फ़ीडबैक अनुस्मारक',
      },
      message: {
        en: 'Reminder: Log engagement & comprehension for Grade 3 EVS (Clean Water & Local Plants).',
        hi: 'अनुस्मारक: कक्षा 3 पर्यावरण अध्ययन (स्वच्छ जल और स्थानीय पौधे) की सहभागिता दर्ज करें।',
      },
      status: 'sent',
      metadata: { lessonPlanId: lessonEvs3._id, weekStartDate },
      sentAt: new Date(Date.now() - 90 * 60 * 1000),
    },
    {
      schoolId: school._id,
      teacherId: sunita._id,
      classId: class12._id,
      type: 'lesson',
      channel: 'in_app',
      language: 'hi',
      title: {
        en: 'Weekly Lesson Plan Ready: Hindi',
        hi: 'साप्ताहिक पाठ योजना तैयार: हिन्दी',
      },
      message: {
        en: 'Your 6-day bilingual Hindi lesson schedule for Grades 1–2 Combined is cached for offline use.',
        hi: 'कक्षा 1–2 संयुक्त की 6-दिवसीय द्विभाषी हिन्दी पाठ योजना ऑफ़लाइन उपयोग हेतु सहेजी गई है।',
      },
      status: 'acknowledged',
      metadata: { lessonPlanId: lessonHindi12._id },
      sentAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      acknowledgedAt: new Date(Date.now() - 20 * 60 * 60 * 1000),
    },
  ]);

  return {
    school,
    usersCount: 4,
    classesCount: 3,
    studentsCount: students.length,
    lessonsCount: 4,
    attendanceRecordsCount: attendanceDocsToCreate.length,
    chronicAbsenteesCount: chronicAbsentees.length,
    alertsCreated: absenteeAlerts.length + 3,
    chronicAbsentees: chronicAbsentees.map((a) => ({
      name: a.studentName,
      consecutiveAbsentDays: a.consecutiveAbsentDays,
      className: a.className.en,
    })),
  };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  connectDB(env.MONGODB_URI)
    .then(() => seedDatabase())
    .then(async (summary) => {
      console.log('Seed completed successfully:', JSON.stringify(summary, null, 2));
      await disconnectDB();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await disconnectDB();
      process.exit(1);
    });
}
