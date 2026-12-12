import Database from 'better-sqlite3';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const defaultDbPath = process.env.VERCEL ? '/tmp/portal.db' : path.join(__dirname, 'portal.db');
const DB_PATH = process.env.DB_PATH || defaultDbPath;

export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

function migrateLegacySchemaIfNeeded(database) {
  const examsTable = database
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'exams'")
    .get();

  if (examsTable && !examsTable.sql.includes("'quiz'")) {
    // Rebuild database tables cleanly if migrating from older pre-dataset schema
    database.pragma('foreign_keys = OFF');
    database.exec(`
      DROP TABLE IF EXISTS notifications;
      DROP TABLE IF EXISTS examAttempts;
      DROP TABLE IF EXISTS examQuestions;
      DROP TABLE IF EXISTS results;
      DROP TABLE IF EXISTS resultsHistory;
      DROP TABLE IF EXISTS exams;
      DROP TABLE IF EXISTS challans;
      DROP TABLE IF EXISTS registrations;
      DROP TABLE IF EXISTS registrationSlots;
      DROP TABLE IF EXISTS registrationWindows;
      DROP TABLE IF EXISTS courseCatalog;
      DROP TABLE IF EXISTS courses;
      DROP TABLE IF EXISTS users;
    `);
    database.pragma('foreign_keys = ON');
  }
}

export function initSchema(database = db) {
  database.pragma('journal_mode = WAL');
  database.pragma('foreign_keys = ON');

  migrateLegacySchemaIfNeeded(database);

  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      rollNumber TEXT UNIQUE,
      email TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('student', 'admin', 'teacher')),
      semester INTEGER,
      department TEXT,
      program TEXT,
      isDefaulter INTEGER NOT NULL DEFAULT 0 CHECK (isDefaulter IN (0, 1))
    );

    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      creditHours INTEGER NOT NULL CHECK (creditHours > 0),
      semester INTEGER NOT NULL,
      department TEXT NOT NULL,
      totalSeats INTEGER NOT NULL CHECK (totalSeats >= 0),
      enrolledCount INTEGER NOT NULL DEFAULT 0 CHECK (enrolledCount >= 0)
    );

    CREATE TABLE IF NOT EXISTS courseCatalog (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      courseCode TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      creditHours INTEGER NOT NULL CHECK (creditHours > 0),
      semester INTEGER NOT NULL,
      offeredThisTerm INTEGER NOT NULL DEFAULT 0 CHECK (offeredThisTerm IN (0, 1))
    );

    CREATE TABLE IF NOT EXISTS registrationWindows (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      semester INTEGER NOT NULL,
      startTime TEXT NOT NULL,
      endTime TEXT NOT NULL,
      isOpen INTEGER NOT NULL DEFAULT 0 CHECK (isOpen IN (0, 1))
    );

    CREATE TABLE IF NOT EXISTS registrationSlots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rollNumber TEXT NOT NULL,
      semester INTEGER NOT NULL,
      slotStart TEXT NOT NULL,
      slotEnd TEXT NOT NULL,
      UNIQUE (student)
    );

    CREATE TABLE IF NOT EXISTS registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      course INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK (status IN ('registered', 'waitlisted', 'dropped')),
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (student, course)
    );

    CREATE TABLE IF NOT EXISTS challans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      challanNumber TEXT NOT NULL UNIQUE,
      student INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      term TEXT,
      amount REAL NOT NULL CHECK (amount >= 0),
      dueDate TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'generated' CHECK (status IN ('generated', 'paid', 'rejected')),
      paidAt TEXT,
      verificationCode TEXT
    );

    CREATE TABLE IF NOT EXISTS exams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('midterm', 'final', 'quiz')),
      date TEXT NOT NULL,
      startTime TEXT NOT NULL,
      durationMinutes INTEGER NOT NULL CHECK (durationMinutes > 0),
      room TEXT NOT NULL,
      totalMarks INTEGER NOT NULL CHECK (totalMarks > 0),
      opensAt TEXT,
      closesAt TEXT,
      isDateSheetPublished INTEGER NOT NULL DEFAULT 0 CHECK (isDateSheetPublished IN (0, 1)),
      isResultPublished INTEGER NOT NULL DEFAULT 0 CHECK (isResultPublished IN (0, 1)),
      isRevised INTEGER NOT NULL DEFAULT 0 CHECK (isRevised IN (0, 1))
    );

    CREATE TABLE IF NOT EXISTS results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
      student INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      marks REAL NOT NULL CHECK (marks >= 0),
      grade TEXT NOT NULL,
      semester INTEGER NOT NULL,
      publishedAt TEXT
    );

    CREATE TABLE IF NOT EXISTS resultsHistory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rollNumber TEXT NOT NULL,
      semester INTEGER NOT NULL,
      courseCode TEXT NOT NULL,
      creditHours INTEGER NOT NULL CHECK (creditHours > 0),
      marks REAL NOT NULL CHECK (marks >= 0),
      totalMarks REAL NOT NULL CHECK (totalMarks > 0),
      grade TEXT NOT NULL,
      gradePoints REAL NOT NULL,
      isPublished INTEGER NOT NULL DEFAULT 1 CHECK (isPublished IN (0, 1))
    );

    CREATE TABLE IF NOT EXISTS examQuestions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
      text TEXT NOT NULL,
      optionsJSON TEXT NOT NULL,
      correctIndex INTEGER NOT NULL,
      marks INTEGER NOT NULL DEFAULT 1 CHECK (marks > 0)
    );

    CREATE TABLE IF NOT EXISTS examAttempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
      student INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      answersJSON TEXT NOT NULL DEFAULT '{}',
      startedAt TEXT NOT NULL,
      submittedAt TEXT,
      score REAL,
      status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'auto_submitted')),
      UNIQUE (exam, student)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      isRead INTEGER NOT NULL DEFAULT 0 CHECK (isRead IN (0, 1))
    );

    CREATE INDEX IF NOT EXISTS idx_users_rollNumber ON users(rollNumber);
    CREATE INDEX IF NOT EXISTS idx_challans_challanNumber ON challans(challanNumber);
    CREATE INDEX IF NOT EXISTS idx_courses_code ON courses(code);
    CREATE INDEX IF NOT EXISTS idx_courseCatalog_courseCode ON courseCatalog(courseCode);

    CREATE INDEX IF NOT EXISTS idx_registrationSlots_student ON registrationSlots(student);
    CREATE INDEX IF NOT EXISTS idx_registrationSlots_rollNumber ON registrationSlots(rollNumber);
    CREATE INDEX IF NOT EXISTS idx_registrations_student ON registrations(student);
    CREATE INDEX IF NOT EXISTS idx_registrations_course ON registrations(course);
    CREATE INDEX IF NOT EXISTS idx_challans_student ON challans(student);
    CREATE INDEX IF NOT EXISTS idx_results_exam_student ON results(exam, student);
    CREATE INDEX IF NOT EXISTS idx_resultsHistory_student ON resultsHistory(student);
    CREATE INDEX IF NOT EXISTS idx_resultsHistory_rollNumber ON resultsHistory(rollNumber);
    CREATE INDEX IF NOT EXISTS idx_resultsHistory_courseCode ON resultsHistory(courseCode);
    CREATE INDEX IF NOT EXISTS idx_exams_course ON exams(course);
    CREATE INDEX IF NOT EXISTS idx_examQuestions_exam ON examQuestions(exam);
    CREATE INDEX IF NOT EXISTS idx_examAttempts_exam_student ON examAttempts(exam, student);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user);
  `);
}

initSchema(db);

export default db;
