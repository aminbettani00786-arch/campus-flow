import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import db, { initSchema } from './db.js';

initSchema(db);

const DUMMY_PASSWORD = 'password123';

function isoDaysFromNow(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

function dateDaysFromNow(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

const seed = db.transaction(() => {
  // Clear all tables in foreign-key-safe order
  db.exec(`
    DELETE FROM notifications;
    DELETE FROM examAttempts;
    DELETE FROM examQuestions;
    DELETE FROM results;
    DELETE FROM exams;
    DELETE FROM challans;
    DELETE FROM registrations;
    DELETE FROM registrationWindows;
    DELETE FROM courses;
    DELETE FROM users;
    DELETE FROM sqlite_sequence;
  `);

  const passwordHash = bcrypt.hashSync(DUMMY_PASSWORD, 10);

  const insertUser = db.prepare(`
    INSERT INTO users (name, rollNumber, email, passwordHash, role, semester, department, isDefaulter)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const accounts = [];

  // 1 Admin
  const adminRes = insertUser.run(
    'Dr. Tariq Mahmood',
    'ADMIN-001',
    'admin@cit.edu.pk',
    passwordHash,
    'admin',
    null,
    'Administration',
    0
  );
  const adminId = adminRes.lastInsertRowid;
  accounts.push({
    role: 'admin',
    name: 'Dr. Tariq Mahmood',
    rollNumber: 'ADMIN-001',
    email: 'admin@cit.edu.pk',
    password: DUMMY_PASSWORD,
    note: 'System Administrator',
  });

  // 1 Teacher
  const teacherRes = insertUser.run(
    'Prof. Ayesha Siddiqui',
    'FAC-001',
    'teacher@cit.edu.pk',
    passwordHash,
    'teacher',
    null,
    'Computer Science',
    0
  );
  const teacherId = teacherRes.lastInsertRowid;
  accounts.push({
    role: 'teacher',
    name: 'Prof. Ayesha Siddiqui',
    rollNumber: 'FAC-001',
    email: 'teacher@cit.edu.pk',
    password: DUMMY_PASSWORD,
    note: 'Faculty / Exam Instructor',
  });

  // 10 Students (1 fee defaulter)
  const studentProfiles = [
    { name: 'Ali Raza', roll: '2024-CS-001', email: 'ali.raza@cit.edu.pk', sem: 4, dept: 'Computer Science', defaulter: 0 },
    { name: 'Fatima Noor', roll: '2024-CS-002', email: 'fatima.noor@cit.edu.pk', sem: 4, dept: 'Computer Science', defaulter: 0 },
    { name: 'Hamza Khan', roll: '2024-CS-003', email: 'hamza.khan@cit.edu.pk', sem: 4, dept: 'Computer Science', defaulter: 0 },
    { name: 'Zainab Tariq', roll: '2024-CS-004', email: 'zainab.tariq@cit.edu.pk', sem: 4, dept: 'Computer Science', defaulter: 0 },
    { name: 'Usman Farooq', roll: '2024-CS-005', email: 'usman.farooq@cit.edu.pk', sem: 4, dept: 'Computer Science', defaulter: 0 },
    { name: 'Hira Malik', roll: '2024-CS-006', email: 'hira.malik@cit.edu.pk', sem: 4, dept: 'Computer Science', defaulter: 0 },
    { name: 'Bilal Ahmed', roll: '2024-CS-007', email: 'bilal.ahmed@cit.edu.pk', sem: 4, dept: 'Software Engineering', defaulter: 0 },
    { name: 'Sana Javed', roll: '2024-CS-008', email: 'sana.javed@cit.edu.pk', sem: 4, dept: 'Software Engineering', defaulter: 0 },
    { name: 'Omar Sheikh', roll: '2024-CS-009', email: 'omar.sheikh@cit.edu.pk', sem: 4, dept: 'Computer Science', defaulter: 0 },
    { name: 'Daniyal Qureshi', roll: '2024-CS-010', email: 'daniyal.qureshi@cit.edu.pk', sem: 4, dept: 'Computer Science', defaulter: 1 },
  ];

  const studentIds = [];
  for (const s of studentProfiles) {
    const res = insertUser.run(
      s.name,
      s.roll,
      s.email,
      passwordHash,
      'student',
      s.sem,
      s.dept,
      s.defaulter
    );
    studentIds.push(res.lastInsertRowid);
    accounts.push({
      role: 'student',
      name: s.name,
      rollNumber: s.roll,
      email: s.email,
      password: DUMMY_PASSWORD,
      note: s.defaulter ? 'FEE DEFAULTER (unpaid overdue challan)' : 'Regular student',
    });
  }

  // 8 Courses (3 with only 3-5 seats)
  const insertCourse = db.prepare(`
    INSERT INTO courses (code, title, creditHours, semester, department, totalSeats, enrolledCount)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const coursesData = [
    { code: 'CS-401', title: 'Operating Systems', cr: 3, sem: 4, dept: 'Computer Science', seats: 40 },
    { code: 'CS-402', title: 'Database Systems', cr: 4, sem: 4, dept: 'Computer Science', seats: 40 },
    { code: 'CS-403', title: 'Computer Networks', cr: 3, sem: 4, dept: 'Computer Science', seats: 4 }, // 4 seats
    { code: 'CS-404', title: 'Software Engineering', cr: 3, sem: 4, dept: 'Computer Science', seats: 5 }, // 5 seats
    { code: 'CS-405', title: 'Artificial Intelligence', cr: 3, sem: 4, dept: 'Computer Science', seats: 3 }, // 3 seats
    { code: 'CS-406', title: 'Theory of Automata', cr: 3, sem: 4, dept: 'Computer Science', seats: 35 },
    { code: 'SE-401', title: 'Web Engineering', cr: 3, sem: 4, dept: 'Software Engineering', seats: 30 },
    { code: 'CS-408', title: 'Information Security', cr: 3, sem: 4, dept: 'Computer Science', seats: 35 },
  ];

  const courseIds = [];
  for (const c of coursesData) {
    const res = insertCourse.run(c.code, c.title, c.cr, c.sem, c.dept, c.seats, 0);
    courseIds.push(res.lastInsertRowid);
  }

  // Registrations + synchronize enrolledCount
  const insertReg = db.prepare(`
    INSERT INTO registrations (student, course, status, createdAt)
    VALUES (?, ?, ?, ?)
  `);
  const incEnrolled = db.prepare('UPDATE courses SET enrolledCount = enrolledCount + 1 WHERE id = ?');

  const enrollPairs = [
    // Students 0..3 enrolled in CS-401 & CS-402
    [0, 0], [1, 0], [2, 0], [3, 0],
    [0, 1], [1, 1], [2, 1], [3, 1],
    // CS-403 (4 seats): 3 registered + 1 seat left
    [0, 2], [1, 2], [4, 2],
    // CS-404 (5 seats): 4 registered + 1 seat left
    [0, 3], [2, 3], [5, 3], [6, 3],
    // CS-405 (3 seats): 2 registered + 1 seat left
    [1, 4], [3, 4],
    // CS-406, SE-401, CS-408
    [4, 5], [5, 5],
    [6, 6], [7, 6],
    [0, 7], [1, 7], [2, 7],
  ];

  for (const [sIdx, cIdx] of enrollPairs) {
    insertReg.run(studentIds[sIdx], courseIds[cIdx], 'registered', isoDaysFromNow(-3));
    incEnrolled.run(courseIds[cIdx]);
  }
  // Add one waitlisted registration on CS-405 to exercise waitlisted status
  insertReg.run(studentIds[7], courseIds[4], 'waitlisted', isoDaysFromNow(-1));

  // Open registration window
  db.prepare(`
    INSERT INTO registrationWindows (semester, startTime, endTime, isOpen)
    VALUES (?, ?, ?, ?)
  `).run(4, isoDaysFromNow(-7), isoDaysFromNow(30), 1);

  // Challans: 6 paid, 4 unpaid ('generated'), including defaulter (student 10)
  const insertChallan = db.prepare(`
    INSERT INTO challans (challanNumber, student, amount, dueDate, status, paidAt, verificationCode)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  let defaulterChallanNo = '';
  for (let i = 0; i < studentIds.length; i++) {
    const challanNo = `CH-2026-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    if (i === 9) defaulterChallanNo = challanNo;
    const isUnpaid = i >= 6; // Students 7, 8, 9, 10 have unpaid ('generated') challans (4 unpaid)
    const dueDate = i === 9 ? dateDaysFromNow(-15) : dateDaysFromNow(14);
    const status = isUnpaid ? 'generated' : 'paid';
    const paidAt = isUnpaid ? null : isoDaysFromNow(-5);
    const verificationCode = isUnpaid ? null : `VER-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    insertChallan.run(challanNo, studentIds[i], 48500, dueDate, status, paidAt, verificationCode);
  }

  // 6 scheduled exams with rooms and times including 1 deliberate clash
  // (CS-401 and CS-402 both scheduled on the same date, startTime 09:00, and Room Hall-A)
  const insertExam = db.prepare(`
    INSERT INTO exams (
      course, title, type, date, startTime, durationMinutes, room, totalMarks,
      opensAt, closesAt, isDateSheetPublished, isResultPublished, isRevised
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const clashDate = dateDaysFromNow(10);
  const scheduledExams = [
    {
      courseId: courseIds[0],
      title: 'Operating Systems Midterm',
      type: 'midterm',
      date: clashDate,
      startTime: '09:00',
      duration: 90,
      room: 'Hall-A',
      totalMarks: 50,
      opensAt: `${clashDate}T09:00:00Z`,
      closesAt: `${clashDate}T10:30:00Z`,
      dateSheet: 1,
      resultPub: 0,
      revised: 0,
    },
    {
      // Deliberate clash with Operating Systems Midterm (same date, time, and room!)
      courseId: courseIds[1],
      title: 'Database Systems Midterm',
      type: 'midterm',
      date: clashDate,
      startTime: '09:00',
      duration: 90,
      room: 'Hall-A',
      totalMarks: 50,
      opensAt: `${clashDate}T09:00:00Z`,
      closesAt: `${clashDate}T10:30:00Z`,
      dateSheet: 1,
      resultPub: 0,
      revised: 1,
    },
    {
      courseId: courseIds[2],
      title: 'Computer Networks Midterm',
      type: 'midterm',
      date: dateDaysFromNow(12),
      startTime: '11:30',
      duration: 90,
      room: 'Lab-201',
      totalMarks: 50,
      opensAt: `${dateDaysFromNow(12)}T11:30:00Z`,
      closesAt: `${dateDaysFromNow(12)}T13:00:00Z`,
      dateSheet: 1,
      resultPub: 0,
      revised: 0,
    },
    {
      courseId: courseIds[3],
      title: 'Software Engineering Midterm',
      type: 'midterm',
      date: dateDaysFromNow(14),
      startTime: '14:00',
      duration: 90,
      room: 'Room-104',
      totalMarks: 50,
      opensAt: `${dateDaysFromNow(14)}T14:00:00Z`,
      closesAt: `${dateDaysFromNow(14)}T15:30:00Z`,
      dateSheet: 1,
      resultPub: 0,
      revised: 0,
    },
    {
      courseId: courseIds[4],
      title: 'Artificial Intelligence Final',
      type: 'final',
      date: dateDaysFromNow(25),
      startTime: '09:00',
      duration: 120,
      room: 'Hall-B',
      totalMarks: 100,
      opensAt: `${dateDaysFromNow(25)}T09:00:00Z`,
      closesAt: `${dateDaysFromNow(25)}T11:00:00Z`,
      dateSheet: 1,
      resultPub: 0,
      revised: 0,
    },
    {
      courseId: courseIds[5],
      title: 'Theory of Automata Final',
      type: 'final',
      date: dateDaysFromNow(27),
      startTime: '14:00',
      duration: 120,
      room: 'Room-302',
      totalMarks: 100,
      opensAt: `${dateDaysFromNow(27)}T14:00:00Z`,
      closesAt: `${dateDaysFromNow(27)}T16:00:00Z`,
      dateSheet: 1,
      resultPub: 0,
      revised: 0,
    },
  ];

  for (const ex of scheduledExams) {
    insertExam.run(
      ex.courseId,
      ex.title,
      ex.type,
      ex.date,
      ex.startTime,
      ex.duration,
      ex.room,
      ex.totalMarks,
      ex.opensAt,
      ex.closesAt,
      ex.dateSheet,
      ex.resultPub,
      ex.revised
    );
  }

  // 1 ready-made MCQ exam with 10 questions open for a long window so judges can test it
  const mcqExamRes = insertExam.run(
    courseIds[7], // CS-408 Information Security
    'Information Security Live MCQ Assessment',
    'midterm',
    dateDaysFromNow(0),
    '00:00',
    60,
    'Online-Portal',
    10,
    isoDaysFromNow(-1),
    isoDaysFromNow(90), // Open for 91 days
    1,
    0,
    0
  );
  const mcqExamId = mcqExamRes.lastInsertRowid;

  const insertQuestion = db.prepare(`
    INSERT INTO examQuestions (exam, text, optionsJSON, correctIndex, marks)
    VALUES (?, ?, ?, ?, ?)
  `);

  const mcqQuestions = [
    {
      text: 'Which principle of the CIA triad ensures that data is not altered in an unauthorized manner?',
      options: ['Confidentiality', 'Integrity', 'Availability', 'Non-repudiation'],
      correctIndex: 1,
    },
    {
      text: 'Which cryptographic algorithm is asymmetric (public-key)?',
      options: ['AES', 'ChaCha20', 'RSA', 'SHA-256'],
      correctIndex: 2,
    },
    {
      text: 'What is the primary purpose of a cryptographic salt when hashing passwords?',
      options: [
        'To encrypt the database connection',
        'To defeat precomputed rainbow table attacks',
        'To compress the password length',
        'To make hashes reversible for admins',
      ],
      correctIndex: 1,
    },
    {
      text: 'Which HTTP status code indicates an unauthenticated request missing valid credentials?',
      options: ['400 Bad Request', '401 Unauthorized', '403 Forbidden', '404 Not Found'],
      correctIndex: 1,
    },
    {
      text: 'Which attack exploits improper parameterization of database queries?',
      options: ['Cross-Site Scripting (XSS)', 'SQL Injection', 'ARP Spoofing', 'Clickjacking'],
      correctIndex: 1,
    },
    {
      text: 'In TLS/HTTPS, what verifies that a server public key belongs to the claimed domain?',
      options: ['A digital certificate signed by a CA', 'A DNS TXT record alone', 'An HTTP cookie', 'A MAC address'],
      correctIndex: 0,
    },
    {
      text: 'Which JWT section contains the claims such as user id and expiration?',
      options: ['Header', 'Payload', 'Signature', 'Salt'],
      correctIndex: 1,
    },
    {
      text: 'What does the principle of least privilege require?',
      options: [
        'Every user gets admin access by default',
        'Passwords expire every 24 hours',
        'Accounts only receive the minimum permissions needed for their task',
        'All traffic bypasses firewalls internally',
      ],
      correctIndex: 2,
    },
    {
      text: 'Which security header helps mitigate Cross-Site Scripting (XSS) by restricting script sources?',
      options: ['Content-Security-Policy', 'Accept-Encoding', 'Cache-Control', 'ETag'],
      correctIndex: 0,
    },
    {
      text: 'Which multi-factor authentication factor is classified as "something you are"?',
      options: ['A password', 'A hardware security key', 'A fingerprint biometric', 'A one-time SMS code'],
      correctIndex: 2,
    },
  ];

  for (const q of mcqQuestions) {
    insertQuestion.run(mcqExamId, q.text, JSON.stringify(q.options), q.correctIndex, 1);
  }

  // Notifications for demo visibility
  const insertNotification = db.prepare(`
    INSERT INTO notifications (user, message, createdAt, isRead)
    VALUES (?, ?, ?, ?)
  `);

  insertNotification.run(
    adminId,
    'Schedule conflict detected: CS-401 and CS-402 both assigned to Hall-A at 09:00.',
    isoDaysFromNow(0),
    0
  );
  insertNotification.run(
    teacherId,
    'Information Security Live MCQ Assessment (10 questions) is open for student testing.',
    isoDaysFromNow(0),
    0
  );
  insertNotification.run(
    studentIds[9],
    `Fee defaulter notice: Challan ${defaulterChallanNo} is overdue. Clear dues to unlock registration.`,
    isoDaysFromNow(-1),
    0
  );

  return {
    accounts,
    summary: {
      users: 12,
      courses: coursesData.length,
      unpaidChallans: 4,
      defaulters: 1,
      scheduledExams: scheduledExams.length,
      mcqExamId,
      mcqQuestions: mcqQuestions.length,
    },
  };
});

const result = seed();

console.log('\n=== Database Seeded Successfully ===');
console.log('Summary:', JSON.stringify(result.summary, null, 2));
console.log('\n=== Dummy Accounts (password for all: password123) ===');
console.table(result.accounts);
