import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import db, { initSchema } from './db.js';
import { invalidateCoursesCache } from './routes/courses.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'seed-data');

function readSeedJson(filename) {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, filename), 'utf8'));
}

export function seedDatabase({ silent = false } = {}) {
  initSchema(db);

  const usersData = readSeedJson('users.json');
  const challansData = readSeedJson('challans.json');
  const catalogData = readSeedJson('course_catalog.json');
  const coursesData = readSeedJson('courses.json');
  const registrationsData = readSeedJson('registrations.json');
  const windowsData = readSeedJson('registration_windows.json');
  const slotsData = readSeedJson('registration_slots.json');
  const dateSheetExamsData = readSeedJson('date_sheet_exams.json');
  const onlineExamsData = readSeedJson('online_exams.json');
  const resultsHistoryData = readSeedJson('results_history.json');

  const nowMs = Date.now();
  const springAnchorMs = Date.parse('2027-01-05T08:00:00+05:00');
  // If system clock is before Spring 2027, shift open windows & slots so active cohorts are testable now
  const shiftMs = nowMs < springAnchorMs ? (nowMs - 4 * 24 * 60 * 60 * 1000) - springAnchorMs : 0;

  function shiftIfNeeded(isoStr) {
    if (!shiftMs) return isoStr;
    return new Date(Date.parse(isoStr) + shiftMs).toISOString();
  }

  // Hash every password with bcrypt before starting transaction (cached per unique plain password for fast repeatable seeding)
  const hashCache = new Map();
  const hashedUsers = usersData.map((u) => {
    const plain = String(u.password);
    let passwordHash = hashCache.get(plain);
    if (!passwordHash) {
      passwordHash = bcrypt.hashSync(plain, 10);
      hashCache.set(plain, passwordHash);
    }
    return { ...u, passwordHash };
  });

  const runSeedTx = db.transaction(() => {
    db.exec(`
      DELETE FROM notifications;
      DELETE FROM examAttempts;
      DELETE FROM examQuestions;
      DELETE FROM results;
      DELETE FROM resultsHistory;
      DELETE FROM exams;
      DELETE FROM challans;
      DELETE FROM registrations;
      DELETE FROM registrationSlots;
      DELETE FROM registrationWindows;
      DELETE FROM courseCatalog;
      DELETE FROM courses;
      DELETE FROM users;
      DELETE FROM sqlite_sequence;
    `);

    const userIdByRoll = new Map();
    const insertUser = db.prepare(`
      INSERT INTO users (name, rollNumber, email, passwordHash, role, semester, department, program, isDefaulter)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const u of hashedUsers) {
      const sem = u.semester === '' || u.semester === null || u.semester === undefined ? null : Number(u.semester);
      const dept = u.department || null;
      const prog = u.program || null;
      const res = insertUser.run(
        u.name,
        u.rollNumber,
        u.email,
        u.passwordHash,
        u.role,
        sem,
        dept,
        prog,
        u.feeDefaulter ? 1 : 0
      );
      userIdByRoll.set(u.rollNumber, Number(res.lastInsertRowid));
    }

    const insertCatalog = db.prepare(`
      INSERT INTO courseCatalog (courseCode, title, creditHours, semester, offeredThisTerm)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const cat of catalogData) {
      insertCatalog.run(
        cat.courseCode,
        cat.title,
        Number(cat.creditHours),
        Number(cat.semester),
        cat.offeredThisTerm ? 1 : 0
      );
    }

    const courseIdByCode = new Map();
    const insertCourse = db.prepare(`
      INSERT INTO courses (code, title, creditHours, semester, department, totalSeats, enrolledCount)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of coursesData) {
      const res = insertCourse.run(
        c.code,
        c.title,
        Number(c.creditHours),
        Number(c.semester),
        c.department,
        Number(c.totalSeats),
        Number(c.enrolledCount)
      );
      courseIdByCode.set(c.code, Number(res.lastInsertRowid));
    }

    const insertChallan = db.prepare(`
      INSERT INTO challans (challanNumber, student, term, amount, dueDate, status, paidAt, verificationCode)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const ch of challansData) {
      const studentId = userIdByRoll.get(ch.rollNumber);
      if (!studentId) throw new Error(`Unknown rollNumber in challans.json: ${ch.rollNumber}`);
      insertChallan.run(
        ch.challanNumber,
        studentId,
        ch.term || null,
        Number(ch.amount),
        ch.dueDate,
        ch.status,
        ch.paidAt ? ch.paidAt : null,
        ch.verificationCode ? ch.verificationCode : null
      );
    }

    const insertReg = db.prepare(`
      INSERT INTO registrations (student, course, status, createdAt)
      VALUES (?, ?, ?, ?)
    `);
    for (const r of registrationsData) {
      const studentId = userIdByRoll.get(r.rollNumber);
      const courseId = courseIdByCode.get(r.courseCode);
      if (!studentId || !courseId) {
        throw new Error(`Invalid registration reference: ${r.rollNumber} -> ${r.courseCode}`);
      }
      insertReg.run(studentId, courseId, r.status, r.createdAt);
    }

    const insertWindow = db.prepare(`
      INSERT INTO registrationWindows (semester, startTime, endTime, isOpen)
      VALUES (?, ?, ?, ?)
    `);
    for (const w of windowsData) {
      const isOpenInt = w.isOpen ? 1 : 0;
      const startTime = isOpenInt ? shiftIfNeeded(w.opensAt) : w.opensAt;
      const endTime = isOpenInt ? shiftIfNeeded(w.closesAt) : w.closesAt;
      insertWindow.run(Number(w.semester), startTime, endTime, isOpenInt);
    }

    const insertSlot = db.prepare(`
      INSERT INTO registrationSlots (student, rollNumber, semester, slotStart, slotEnd)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const s of slotsData) {
      const studentId = userIdByRoll.get(s.rollNumber);
      if (!studentId) throw new Error(`Unknown rollNumber in registration_slots.json: ${s.rollNumber}`);
      insertSlot.run(
        studentId,
        s.rollNumber,
        Number(s.semester),
        shiftIfNeeded(s.slotStart),
        shiftIfNeeded(s.slotEnd)
      );
    }

    const insertExam = db.prepare(`
      INSERT INTO exams (
        course, title, type, date, startTime, durationMinutes, room, totalMarks,
        opensAt, closesAt, isDateSheetPublished, isResultPublished, isRevised
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const ex of dateSheetExamsData) {
      const courseId = courseIdByCode.get(ex.courseCode);
      if (!courseId) throw new Error(`Unknown courseCode in date_sheet_exams.json: ${ex.courseCode}`);
      insertExam.run(
        courseId,
        ex.title,
        ex.type,
        ex.date,
        ex.startTime,
        Number(ex.durationMinutes),
        ex.room,
        Number(ex.totalMarks),
        null,
        null,
        0, // unpublished date sheet
        0,
        0
      );
    }

    const insertQuestion = db.prepare(`
      INSERT INTO examQuestions (exam, text, optionsJSON, correctIndex, marks)
      VALUES (?, ?, ?, ?, ?)
    `);

    const onlineExamIds = [];
    for (const ox of onlineExamsData) {
      const courseId = courseIdByCode.get(ox.courseCode);
      if (!courseId) throw new Error(`Unknown courseCode in online_exams.json: ${ox.courseCode}`);

      const opensAt = new Date(nowMs + Number(ox.opensInMinutes) * 60 * 1000).toISOString();
      const closesAt = new Date(nowMs + Number(ox.closesInMinutes) * 60 * 1000).toISOString();
      const date = opensAt.slice(0, 10);
      const startTime = opensAt.slice(11, 16);

      const exRes = insertExam.run(
        courseId,
        ox.title,
        ox.type || 'quiz',
        date,
        startTime,
        Number(ox.durationMinutes),
        'Online-Portal',
        Number(ox.totalMarks),
        opensAt,
        closesAt,
        0,
        0,
        0
      );
      const examId = Number(exRes.lastInsertRowid);
      onlineExamIds.push({ courseCode: ox.courseCode, examId, title: ox.title });

      for (const q of ox.questions) {
        insertQuestion.run(
          examId,
          q.text,
          JSON.stringify(q.options),
          Number(q.correctIndex),
          Number(q.marks ?? 1)
        );
      }
    }

    const insertHistory = db.prepare(`
      INSERT INTO resultsHistory (
        student, rollNumber, semester, courseCode, creditHours, marks, totalMarks, grade, gradePoints, isPublished
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const h of resultsHistoryData) {
      const studentId = userIdByRoll.get(h.rollNumber);
      if (!studentId) throw new Error(`Unknown rollNumber in results_history.json: ${h.rollNumber}`);
      insertHistory.run(
        studentId,
        h.rollNumber,
        Number(h.semester),
        h.courseCode,
        Number(h.creditHours),
        Number(h.marks),
        Number(h.totalMarks),
        h.grade,
        Number(h.gradePoints),
        h.isPublished ? 1 : 0
      );
    }

    return {
      summary: {
        users: hashedUsers.length,
        challans: challansData.length,
        courseCatalog: catalogData.length,
        courses: coursesData.length,
        registrations: registrationsData.length,
        registrationWindows: windowsData.length,
        registrationSlots: slotsData.length,
        dateSheetExams: dateSheetExamsData.length,
        onlineExams: onlineExamsData.length,
        resultsHistory: resultsHistoryData.length,
      },
      onlineExamIds,
    };
  });

  const outcome = runSeedTx();
  invalidateCoursesCache();

  if (!silent) {
    console.log('\n=== Official UniversityChaos Dataset Seeded Successfully ===');
    console.log('Summary:', JSON.stringify(outcome.summary, null, 2));
    console.log('Online Exams:', JSON.stringify(outcome.onlineExamIds, null, 2));
    console.log('\n=== Key Demo Accounts ===');
    console.table([
      { role: 'admin', rollNumber: 'ADMIN-001', email: 'admin@cite.test', password: 'Admin@123', note: 'Full access' },
      { role: 'teacher', rollNumber: 'TCH-001', email: 'teacher@cite.test', password: 'Teacher@123', note: 'Creates exams' },
      { role: 'student', rollNumber: 'FA24-BCS-001', email: 'fa24-bai... / roll', password: 'Student@123', note: 'Sem 6, paid, CSC361+CSC362' },
      { role: 'student', rollNumber: 'FA24-BCS-002', email: 'roll/email', password: 'Student@123', note: 'Sem 6, paid' },
      { role: 'student', rollNumber: 'FA24-BCS-003', email: 'roll/email', password: 'Student@123', note: 'Sem 6, fee unpaid' },
      { role: 'student', rollNumber: 'FA24-BAI-002', email: 'roll/email', password: 'Student@123', note: 'Sem 6, paid, 17 credit hours' },
      { role: 'student', rollNumber: 'FA25-BCS-001', email: 'roll/email', password: 'Student@123', note: 'Sem 4, paid, window closed' },
      { role: 'student', rollNumber: 'FA25-BCS-002', email: 'roll/email', password: 'Student@123', note: 'Sem 4, fee unpaid + defaulter' },
      { role: 'student', rollNumber: 'FA23-BCS-001', email: 'roll/email', password: 'Student@123', note: 'Sem 8, paid, CGPA 3.68' },
      { role: 'student', rollNumber: 'FA26-BCS-001', email: 'roll/email', password: 'Student@123', note: 'Sem 2, paid, Sem 1 history' },
    ]);
  }

  return outcome;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  seedDatabase();
}
