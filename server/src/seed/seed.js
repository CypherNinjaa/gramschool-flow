import path from 'node:path';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { School } from '../models/School.js';
import { User } from '../models/User.js';
import { ClassRoom } from '../models/ClassRoom.js';
import { Subject } from '../models/Subject.js';
import { Student } from '../models/Student.js';
import { ScheduleSlot } from '../models/ScheduleSlot.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { validateScheduleCandidate } from '../services/scheduleConflictService.js';
import { addDaysLocal, getLocalDateString } from '../utils/time.js';

const OAKRIDGE_STUDENTS = {
  'Grade 1': [
    ['01', 'Aarav Patel', 'Rajesh Patel', '+91 98201 11001', 'male', '2019-04-12'],
    ['02', 'Ananya Iyer', 'Subramanian Iyer', '+91 98201 11002', 'female', '2019-06-23'],
    ['03', 'Vihaan Kulkarni', 'Prakash Kulkarni', '+91 98201 11003', 'male', '2019-02-15'],
    ['04', 'Diya Banerjee', 'Sourav Banerjee', '+91 98201 11004', 'female', '2019-08-09'],
    ['05', 'Kabir Malhotra', 'Nikhil Malhotra', '+91 98201 11005', 'male', '2019-01-30'],
    ['06', 'Myra Deshmukh', 'Sanjay Deshmukh', '+91 98201 11006', 'female', '2019-11-18'],
    ['07', 'Reyansh Gupta', 'Manoj Gupta', '+91 98201 11007', 'male', '2019-05-04'],
    ['08', 'Ira Choudhary', 'Mahesh Choudhary', '+91 98201 11008', 'female', '2019-09-27'],
    ['09', 'Advait Menon', 'Harish Menon', '+91 98201 11009', 'male', '2019-07-11'],
  ],
  'Grade 2': [
    ['01', 'Saanvi Reddy', 'Venkat Reddy', '+91 98202 22001', 'female', '2018-03-19'],
    ['02', 'Arjun Rao', 'Srinivas Rao', '+91 98202 22002', 'male', '2018-05-22'],
    ['03', 'Kiara Sengupta', 'Arindam Sengupta', '+91 98202 22003', 'female', '2018-10-08'],
    ['04', 'Vivaan Joshi', 'Deepak Joshi', '+91 98202 22004', 'male', '2018-01-14'],
    ['05', 'Aadhya Tiwari', 'Alok Tiwari', '+91 98202 22005', 'female', '2018-07-29'],
    ['06', 'Ishaan Bhatia', 'Tarun Bhatia', '+91 98202 22006', 'male', '2018-04-06'],
    ['07', 'Navya Mishra', 'Rakesh Mishra', '+91 98202 22007', 'female', '2018-12-03'],
    ['08', 'Dhruv Saxena', 'Pankaj Saxena', '+91 98202 22008', 'male', '2018-08-17'],
    ['09', 'Meera Krishnan', 'Anand Krishnan', '+91 98202 22009', 'female', '2018-09-25'],
  ],
  'Grade 3': [
    ['01', 'Rohan Chatterjee', 'Debashish Chatterjee', '+91 98203 33001', 'male', '2017-02-10'],
    ['02', 'Pari Aggarwal', 'Sandeep Aggarwal', '+91 98203 33002', 'female', '2017-06-14'],
    ['03', 'Atharv Sinha', 'Vivek Sinha', '+91 98203 33003', 'male', '2017-09-05'],
    ['04', 'Zoya Khan', 'Imran Khan', '+91 98203 33004', 'female', '2017-11-21'],
    ['05', 'Pranav Pillai', 'Ramesh Pillai', '+91 98203 33005', 'male', '2017-03-28'],
    ['06', 'Riya Chauhan', 'Devendra Chauhan', '+91 98203 33006', 'female', '2017-07-16'],
    ['07', 'Yashwant Gowda', 'Naveen Gowda', '+91 98203 33007', 'male', '2017-01-09'],
    ['08', 'Tara Nambiar', 'Sunil Nambiar', '+91 98203 33008', 'female', '2017-05-30'],
    ['09', 'Siddharth Bose', 'Kunal Bose', '+91 98203 33009', 'male', '2017-10-12'],
  ],
  'Grade 4': [
    ['01', 'Devansh Tripathi', 'Ashok Tripathi', '+91 98204 44001', 'male', '2016-04-03'],
    ['02', 'Nitya Subramanian', 'Karthik Subramanian', '+91 98204 44002', 'female', '2016-08-18'],
    ['03', 'Krish Mehta', 'Hitesh Mehta', '+91 98204 44003', 'male', '2016-01-24'],
    ['04', 'Aarohi Pawar', 'Ganesh Pawar', '+91 98204 44004', 'female', '2016-06-09'],
    ['05', 'Shaurya Gill', 'Harpreet Gill', '+91 98204 44005', 'male', '2016-11-15'],
    ['06', 'Anvi Dubey', 'Prashant Dubey', '+91 98204 44006', 'female', '2016-03-27'],
    ['07', 'Rudra Pandey', 'Vinod Pandey', '+91 98204 44007', 'male', '2016-09-11'],
    ['08', 'Kavya Hegde', 'Suresh Hegde', '+91 98204 44008', 'female', '2016-07-07'],
    ['09', 'Samarth Bhardwaj', 'Ajay Bhardwaj', '+91 98204 44009', 'male', '2016-12-20'],
  ],
};

const RIVERDALE_STUDENTS = [
  ['01', 'Nikhil Verma', 'Ramesh Verma', '+91 98301 55001', 'male', '2019-03-11'],
  ['02', 'Shreya Sen', 'Pradeep Sen', '+91 98301 55002', 'female', '2019-05-19'],
  ['03', 'Aryan Thakur', 'Mohit Thakur', '+91 98301 55003', 'male', '2019-08-02'],
  ['04', 'Pooja Mahajan', 'Sunil Mahajan', '+91 98301 55004', 'female', '2019-10-14'],
  ['05', 'Karan Shetty', 'Rajan Shetty', '+91 98301 55005', 'male', '2019-01-28'],
];

function buildDeterministicAttendance(students, dayOffset, classIndex) {
  const entries = students.map((student, idx) => {
    const marker = (idx + dayOffset * 3 + classIndex * 2) % 9;
    let status = 'present';
    let note = '';
    if (marker === 7) {
      status = 'absent';
      note = 'Informed absence by guardian';
    } else if (marker === 8) {
      status = 'late';
      note = 'Arrived 10 mins late';
    }
    return {
      studentId: student._id,
      status,
      note,
    };
  });

  const summary = entries.reduce(
    (acc, entry) => {
      acc.total += 1;
      acc[entry.status] += 1;
      return acc;
    },
    { total: 0, present: 0, absent: 0, late: 0 }
  );

  return { entries, summary };
}

export async function seedDatabase(uri = env.mongodbUri) {
  await connectDB(uri);

  await Promise.all([
    AttendanceRecord.deleteMany({}),
    ScheduleSlot.deleteMany({}),
    Student.deleteMany({}),
    ClassRoom.deleteMany({}),
    Subject.deleteMany({}),
    User.deleteMany({}),
    School.deleteMany({}),
  ]);

  await Promise.all([
    School.syncIndexes(),
    User.syncIndexes(),
    ClassRoom.syncIndexes(),
    Subject.syncIndexes(),
    Student.syncIndexes(),
    ScheduleSlot.syncIndexes(),
    AttendanceRecord.syncIndexes(),
  ]);

  // 1. Schools
  const [oakridge, riverdale] = await School.create([
    {
      name: 'Oakridge Academy',
      code: 'OAK-2026',
      address: '42 Vidya Vihar Marg, Sector 14, Pune, Maharashtra',
      board: 'CBSE',
      academicSession: '2026-27',
      workStartTime: '08:00',
      workEndTime: '15:00',
      defaultSlotMinutes: 60,
      activeDays: [0, 1, 2, 3, 4, 5, 6],
      phone: '+91 20 2645 8100',
      email: 'office@oakridge.edu',
    },
    {
      name: 'Riverdale Public School',
      code: 'RIV-2026',
      address: '18 Riverfront Avenue, Civil Lines, Jaipur, Rajasthan',
      board: 'CBSE',
      academicSession: '2026-27',
      workStartTime: '08:00',
      workEndTime: '15:00',
      defaultSlotMinutes: 60,
      activeDays: [0, 1, 2, 3, 4, 5, 6],
      phone: '+91 141 270 4200',
      email: 'office@riverdale.edu',
    },
  ]);

  // 2. Subjects
  const oakSubjectsList = await Subject.create([
    {
      schoolId: oakridge._id,
      name: 'Mathematics',
      code: 'MTH-101',
      colorToken: 'cobalt',
      weeklyTargetPeriods: 6,
    },
    {
      schoolId: oakridge._id,
      name: 'Science',
      code: 'SCI-102',
      colorToken: 'teal',
      weeklyTargetPeriods: 5,
    },
    {
      schoolId: oakridge._id,
      name: 'English',
      code: 'ENG-103',
      colorToken: 'plum',
      weeklyTargetPeriods: 5,
    },
    {
      schoolId: oakridge._id,
      name: 'Social Studies',
      code: 'SST-104',
      colorToken: 'ochre',
      weeklyTargetPeriods: 4,
    },
    {
      schoolId: oakridge._id,
      name: 'Computer Science',
      code: 'CSC-105',
      colorToken: 'forest',
      weeklyTargetPeriods: 4,
    },
    {
      schoolId: oakridge._id,
      name: 'Hindi',
      code: 'HIN-106',
      colorToken: 'coral',
      weeklyTargetPeriods: 4,
    },
  ]);

  const oakSubjects = Object.fromEntries(oakSubjectsList.map((s) => [s.code, s]));

  const [rivMath, rivEnglish] = await Subject.create([
    {
      schoolId: riverdale._id,
      name: 'Mathematics',
      code: 'MTH-201',
      colorToken: 'cobalt',
      weeklyTargetPeriods: 5,
    },
    {
      schoolId: riverdale._id,
      name: 'English',
      code: 'ENG-202',
      colorToken: 'plum',
      weeklyTargetPeriods: 5,
    },
  ]);

  // 3. Users (Admin + Teachers + Default Student Hash)
  const [adminPasswordHash, teacherPasswordHash, studentPasswordHash] = await Promise.all([
    bcrypt.hash('Admin@123', 10),
    bcrypt.hash('Teacher@123', 10),
    bcrypt.hash('Student@123', 10),
  ]);

  const admin = await User.create({
    schoolId: oakridge._id,
    fullName: 'Dr. Kavita Deshpande',
    email: 'admin@oakridge.edu',
    employeeCode: 'ADM-001',
    passwordHash: adminPasswordHash,
    role: 'admin',
    status: 'active',
    phone: '+91 98200 00001',
    specialization: 'School Administration',
  });

  const oakTeachersList = await User.create([
    {
      schoolId: oakridge._id,
      fullName: 'Rohan Sharma',
      email: 'rohan.sharma@oakridge.edu',
      employeeCode: 'TCH-101',
      passwordHash: teacherPasswordHash,
      role: 'teacher',
      status: 'active',
      phone: '+91 98200 10101',
      specialization: 'Mathematics',
      subjectIds: [oakSubjects['MTH-101']._id],
    },
    {
      schoolId: oakridge._id,
      fullName: 'Priya Nair',
      email: 'priya.nair@oakridge.edu',
      employeeCode: 'TCH-102',
      passwordHash: teacherPasswordHash,
      role: 'teacher',
      status: 'active',
      phone: '+91 98200 10102',
      specialization: 'English',
      subjectIds: [oakSubjects['ENG-103']._id],
    },
    {
      schoolId: oakridge._id,
      fullName: 'Amit Verma',
      email: 'amit.verma@oakridge.edu',
      employeeCode: 'TCH-103',
      passwordHash: teacherPasswordHash,
      role: 'teacher',
      status: 'active',
      phone: '+91 98200 10103',
      specialization: 'Science',
      subjectIds: [oakSubjects['SCI-102']._id],
    },
    {
      schoolId: oakridge._id,
      fullName: 'Neha Kapoor',
      email: 'neha.kapoor@oakridge.edu',
      employeeCode: 'TCH-104',
      passwordHash: teacherPasswordHash,
      role: 'teacher',
      status: 'active',
      phone: '+91 98200 10104',
      specialization: 'Social Studies',
      subjectIds: [oakSubjects['SST-104']._id],
    },
    {
      schoolId: oakridge._id,
      fullName: 'Vikram Joshi',
      email: 'vikram.joshi@oakridge.edu',
      employeeCode: 'TCH-105',
      passwordHash: teacherPasswordHash,
      role: 'teacher',
      status: 'active',
      phone: '+91 98200 10105',
      specialization: 'Computer Science',
      subjectIds: [oakSubjects['CSC-105']._id],
    },
    {
      schoolId: oakridge._id,
      fullName: 'Meera Das',
      email: 'meera.das@oakridge.edu',
      employeeCode: 'TCH-106',
      passwordHash: teacherPasswordHash,
      role: 'teacher',
      status: 'active',
      phone: '+91 98200 10106',
      specialization: 'Hindi',
      subjectIds: [oakSubjects['HIN-106']._id],
    },
  ]);

  const oakTeachers = Object.fromEntries(oakTeachersList.map((t) => [t.employeeCode, t]));

  const rivTeacher = await User.create({
    schoolId: riverdale._id,
    fullName: 'Suresh Menon',
    email: 'suresh.menon@riverdale.edu',
    employeeCode: 'RIV-101',
    passwordHash: teacherPasswordHash,
    role: 'teacher',
    status: 'active',
    phone: '+91 98300 20101',
    specialization: 'Mathematics & English',
    subjectIds: [rivMath._id, rivEnglish._id],
  });

  // 4. Classes
  const [grade1, grade2, grade3, grade4] = await ClassRoom.create([
    {
      schoolId: oakridge._id,
      name: 'Grade 1',
      section: 'A',
      roomNumber: '101',
      academicYear: '2026-27',
      classTeacherId: oakTeachers['TCH-101']._id,
    },
    {
      schoolId: oakridge._id,
      name: 'Grade 2',
      section: 'A',
      roomNumber: '102',
      academicYear: '2026-27',
      classTeacherId: oakTeachers['TCH-102']._id,
    },
    {
      schoolId: oakridge._id,
      name: 'Grade 3',
      section: 'A',
      roomNumber: '201',
      academicYear: '2026-27',
      classTeacherId: oakTeachers['TCH-103']._id,
    },
    {
      schoolId: oakridge._id,
      name: 'Grade 4',
      section: 'A',
      roomNumber: '202',
      academicYear: '2026-27',
      classTeacherId: oakTeachers['TCH-104']._id,
    },
  ]);

  const rivGrade1 = await ClassRoom.create({
    schoolId: riverdale._id,
    name: 'Grade 1',
    section: 'A',
    roomNumber: 'R-101',
    academicYear: '2026-27',
    classTeacherId: rivTeacher._id,
  });

  // 5. Students
  const oakClassesByName = {
    'Grade 1': grade1,
    'Grade 2': grade2,
    'Grade 3': grade3,
    'Grade 4': grade4,
  };

  const studentsByClassId = new Map();
  for (const [gradeName, roster] of Object.entries(OAKRIDGE_STUDENTS)) {
    const cls = oakClassesByName[gradeName];
    const gradeCode = `${cls.name}${cls.section}`.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const docs = await Student.create(
      roster.map(([rollNumber, fullName, guardianName, guardianPhone, gender, dateOfBirth]) => {
        const studentCode = `OAK-${gradeCode}-${rollNumber}`;
        const firstSlug = fullName.split(' ')[0].toLowerCase().replace(/[^a-z]/g, '');
        return {
          schoolId: oakridge._id,
          classId: cls._id,
          rollNumber,
          studentCode,
          email: `${firstSlug}.${gradeCode.toLowerCase()}${rollNumber}@oakridge.edu`,
          passwordHash: studentPasswordHash,
          fullName,
          guardianName,
          guardianPhone,
          gender,
          dateOfBirth,
          status: 'active',
        };
      })
    );
    studentsByClassId.set(String(cls._id), docs);
  }

  const rivStudents = await Student.create(
    RIVERDALE_STUDENTS.map(
      ([rollNumber, fullName, guardianName, guardianPhone, gender, dateOfBirth]) => {
        const firstSlug = fullName.split(' ')[0].toLowerCase().replace(/[^a-z]/g, '');
        return {
          schoolId: riverdale._id,
          classId: rivGrade1._id,
          rollNumber,
          studentCode: `RIV-GRADE1A-${rollNumber}`,
          email: `${firstSlug}.r1a${rollNumber}@riverdale.edu`,
          passwordHash: studentPasswordHash,
          fullName,
          guardianName,
          guardianPhone,
          gender,
          dateOfBirth,
          status: 'active',
        };
      }
    )
  );
  studentsByClassId.set(String(rivGrade1._id), rivStudents);

  // 6. Conflict-free Weekly Timetable (24 Oakridge slots Mon-Sat + 2 Riverdale slots)
  const oakSlotsPlan = [
    // Monday (0) — Rohan Sharma in Grade 1-A 09:00-10:00 and Grade 2-A 10:00-11:00
    { cls: grade1, teacher: 'TCH-101', subject: 'MTH-101', day: 0, start: '09:00', end: '10:00', notes: 'Number sense & addition' },
    { cls: grade1, teacher: 'TCH-102', subject: 'ENG-103', day: 0, start: '10:00', end: '11:00', notes: 'Phonics & reading circle' },
    { cls: grade2, teacher: 'TCH-103', subject: 'SCI-102', day: 0, start: '09:00', end: '10:00', notes: 'Plants & habitats' },
    { cls: grade2, teacher: 'TCH-101', subject: 'MTH-101', day: 0, start: '10:00', end: '11:00', notes: 'Place value workshop' },
    { cls: grade3, teacher: 'TCH-104', subject: 'SST-104', day: 0, start: '09:00', end: '10:00', notes: 'Maps & directions' },
    { cls: grade4, teacher: 'TCH-105', subject: 'CSC-105', day: 0, start: '11:00', end: '12:00', room: 'Lab 1', notes: 'Scratch logic blocks' },

    // Tuesday (1)
    { cls: grade1, teacher: 'TCH-106', subject: 'HIN-106', day: 1, start: '09:00', end: '10:00', notes: 'Varnamala practice' },
    { cls: grade2, teacher: 'TCH-102', subject: 'ENG-103', day: 1, start: '09:00', end: '10:00', notes: 'Grammar & comprehension' },
    { cls: grade3, teacher: 'TCH-103', subject: 'SCI-102', day: 1, start: '10:00', end: '11:00', notes: 'States of matter lab' },
    { cls: grade4, teacher: 'TCH-101', subject: 'MTH-101', day: 1, start: '10:00', end: '11:00', notes: 'Fractions & decimals' },

    // Wednesday (2)
    { cls: grade1, teacher: 'TCH-103', subject: 'SCI-102', day: 2, start: '10:00', end: '11:00', notes: 'Five senses exploration' },
    { cls: grade2, teacher: 'TCH-105', subject: 'CSC-105', day: 2, start: '11:00', end: '12:00', room: 'Lab 1', notes: 'Keyboarding basics' },
    { cls: grade3, teacher: 'TCH-101', subject: 'MTH-101', day: 2, start: '09:00', end: '10:00', notes: 'Multiplication tables' },
    { cls: grade4, teacher: 'TCH-104', subject: 'SST-104', day: 2, start: '09:00', end: '10:00', notes: 'Indian rivers & plains' },

    // Thursday (3)
    { cls: grade1, teacher: 'TCH-105', subject: 'CSC-105', day: 3, start: '11:00', end: '12:00', room: 'Lab 1', notes: 'Mouse & drawing lab' },
    { cls: grade2, teacher: 'TCH-106', subject: 'HIN-106', day: 3, start: '10:00', end: '11:00', notes: 'Story recitation' },
    { cls: grade3, teacher: 'TCH-102', subject: 'ENG-103', day: 3, start: '10:00', end: '11:00', notes: 'Creative writing' },
    { cls: grade4, teacher: 'TCH-103', subject: 'SCI-102', day: 3, start: '11:00', end: '12:00', notes: 'Solar system project' },

    // Friday (4)
    { cls: grade1, teacher: 'TCH-104', subject: 'SST-104', day: 4, start: '09:00', end: '10:00', notes: 'My neighborhood' },
    { cls: grade2, teacher: 'TCH-103', subject: 'SCI-102', day: 4, start: '10:00', end: '11:00', notes: 'Water cycle diagram' },
    { cls: grade3, teacher: 'TCH-106', subject: 'HIN-106', day: 4, start: '11:00', end: '12:00', notes: 'Grammar & dictation' },
    { cls: grade4, teacher: 'TCH-102', subject: 'ENG-103', day: 4, start: '09:00', end: '10:00', notes: 'Poetry & vocabulary' },

    // Saturday (5)
    { cls: grade3, teacher: 'TCH-105', subject: 'CSC-105', day: 5, start: '09:00', end: '10:00', room: 'Lab 1', notes: 'Digital safety & typing' },
    { cls: grade4, teacher: 'TCH-106', subject: 'HIN-106', day: 5, start: '10:00', end: '11:00', notes: 'Essay workshop' },
  ];

  for (const item of oakSlotsPlan) {
    const validated = await validateScheduleCandidate({
      schoolId: String(oakridge._id),
      classId: String(item.cls._id),
      teacherId: String(oakTeachers[item.teacher]._id),
      subjectId: String(oakSubjects[item.subject]._id),
      dayOfWeek: item.day,
      startTime: item.start,
      endTime: item.end,
    });

    await ScheduleSlot.create({
      schoolId: oakridge._id,
      classId: item.cls._id,
      teacherId: oakTeachers[item.teacher]._id,
      subjectId: oakSubjects[item.subject]._id,
      dayOfWeek: item.day,
      startTime: item.start,
      endTime: item.end,
      startMin: validated.startMin,
      endMin: validated.endMin,
      room: item.room || item.cls.roomNumber,
      notes: item.notes,
    });
  }

  // Riverdale sample slots
  const rivSlots = [
    { subject: rivMath, day: 0, start: '09:00', end: '10:00', notes: 'Foundation numeracy' },
    { subject: rivEnglish, day: 1, start: '10:00', end: '11:00', notes: 'Reading fluency' },
  ];
  for (const item of rivSlots) {
    const validated = await validateScheduleCandidate({
      schoolId: String(riverdale._id),
      classId: String(rivGrade1._id),
      teacherId: String(rivTeacher._id),
      subjectId: String(item.subject._id),
      dayOfWeek: item.day,
      startTime: item.start,
      endTime: item.end,
    });
    await ScheduleSlot.create({
      schoolId: riverdale._id,
      classId: rivGrade1._id,
      teacherId: rivTeacher._id,
      subjectId: item.subject._id,
      dayOfWeek: item.day,
      startTime: item.start,
      endTime: item.end,
      startMin: validated.startMin,
      endMin: validated.endMin,
      room: rivGrade1.roomNumber,
      notes: item.notes,
    });
  }

  // 7. Attendance Records (past 4 days for all Oakridge classes + today for Grade 1-A & Grade 3-A only)
  const now = new Date();
  const todayStr = getLocalDateString(now);
  const oakClasses = [grade1, grade2, grade3, grade4];

  for (let offset = 4; offset >= 1; offset -= 1) {
    const dateStr = addDaysLocal(now, -offset);
    for (let idx = 0; idx < oakClasses.length; idx += 1) {
      const cls = oakClasses[idx];
      const roster = studentsByClassId.get(String(cls._id));
      const { entries, summary } = buildDeterministicAttendance(roster, offset, idx);
      await AttendanceRecord.create({
        schoolId: oakridge._id,
        classId: cls._id,
        date: dateStr,
        takenByTeacherId: cls.classTeacherId,
        entries,
        summary,
        submittedAt: new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset, 9, 15),
      });
    }
  }

  // Today: Grade 1-A and Grade 3-A submitted; Grade 2-A and Grade 4-A remain Pending
  for (const [idx, cls] of [
    [0, grade1],
    [2, grade3],
  ]) {
    const roster = studentsByClassId.get(String(cls._id));
    const { entries, summary } = buildDeterministicAttendance(roster, 0, idx);
    await AttendanceRecord.create({
      schoolId: oakridge._id,
      classId: cls._id,
      date: todayStr,
      takenByTeacherId: cls.classTeacherId,
      entries,
      summary,
      submittedAt: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 8, 45),
    });
  }

  // Also seed today's attendance for Riverdale Grade 1-A
  const rivAtt = buildDeterministicAttendance(rivStudents, 0, 0);
  await AttendanceRecord.create({
    schoolId: riverdale._id,
    classId: rivGrade1._id,
    date: todayStr,
    takenByTeacherId: rivTeacher._id,
    entries: rivAtt.entries,
    summary: rivAtt.summary,
    submittedAt: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 8, 50),
  });

  return {
    schools: [oakridge, riverdale],
    admin,
    oakTeachers,
    oakClasses,
    todayStr,
  };
}

// Run when invoked directly via `node src/seed/seed.js`
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  seedDatabase()
    .then((result) => {
      // eslint-disable-next-line no-console
      console.log(
        `Seeded School Studio OS database (${env.mongodbUri}) successfully for date ${result.todayStr}.`
      );
      // eslint-disable-next-line no-console
      console.log('Admin login:   admin@oakridge.edu / Admin@123 (ADM-001)');
      // eslint-disable-next-line no-console
      console.log('Teacher login: rohan.sharma@oakridge.edu / Teacher@123 (TCH-101)');
      return disconnectDB();
    })
    .then(() => process.exit(0))
    .catch(async (err) => {
      // eslint-disable-next-line no-console
      console.error('Seed failed:', err);
      await disconnectDB();
      process.exit(1);
    });
}
