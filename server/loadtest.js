import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import db from './db.js';
import { getJwtSecret } from './middleware/auth.js';
import { seedDatabase } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

for (const envPath of [path.resolve(__dirname, '../.env'), path.resolve(__dirname, '.env')]) {
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  }
}

const PORT = Number(process.env.PORT) || 5000;
const BASE_URL = process.env.LOADTEST_URL || `http://127.0.0.1:${PORT}`;

function get50PaidSem6StudentsForCourse(courseId, courseCreditHours) {
  const candidates = db
    .prepare(
      `SELECT u.id, u.name, u.rollNumber, u.email, u.semester, u.department, u.program
       FROM users u
       JOIN challans ch ON ch.student = u.id AND ch.status = 'paid'
       WHERE u.role = 'student' AND u.semester = 6 AND u.isDefaulter = 0
         AND u.id NOT IN (
           SELECT r.student FROM registrations r WHERE r.course = ? AND r.status != 'dropped'
         )
         AND (
           SELECT COALESCE(SUM(c.creditHours), 0)
           FROM registrations r
           JOIN courses c ON c.id = r.course
           WHERE r.student = u.id AND r.status = 'registered'
         ) + ? <= 18
       ORDER BY u.id ASC
       LIMIT 50`
    )
    .all(courseId, courseCreditHours);

  if (candidates.length < 50) {
    throw new Error(`Expected at least 50 eligible paid semester 6 students, found ${candidates.length}.`);
  }

  const secret = getJwtSecret();
  return candidates.map((u) => ({
    ...u,
    token: jwt.sign(
      {
        id: u.id,
        name: u.name,
        rollNumber: u.rollNumber,
        email: u.email,
        role: 'student',
        semester: u.semester,
        department: u.department,
        program: u.program,
        isDefaulter: false,
        feeDefaulter: false,
      },
      secret,
      { expiresIn: '1h' }
    ),
  }));
}

async function runBurst(courseId, students) {
  const startedAt = performance.now();
  const responses = await Promise.all(
    students.map(async (student) => {
      try {
        const res = await fetch(`${BASE_URL}/api/registrations`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Connection: 'close',
            Authorization: `Bearer ${student.token}`,
          },
          body: JSON.stringify({ courseId }),
        });
        const body = await res.json().catch(() => ({}));
        return { status: res.status, body };
      } catch (err) {
        return { status: 0, body: { error: err?.cause?.code || err.message } };
      }
    })
  );

  const durationMs = Number((performance.now() - startedAt).toFixed(2));
  const succeeded = responses.filter((r) => r.status === 201).length;
  const courseFull = responses.filter((r) => r.status === 409).length;
  const rateLimited = responses.filter((r) => r.status === 429).length;
  const other = responses.filter((r) => r.status !== 201 && r.status !== 409);

  return { succeeded, courseFull, rateLimited, other, durationMs };
}

async function runAllLoadTests() {
  try {
    const healthRes = await fetch(`${BASE_URL}/api/health`, {
      headers: { Connection: 'close' },
    });
    if (!healthRes.ok) throw new Error(`Health check returned ${healthRes.status}`);
  } catch (err) {
    console.error(`Cannot reach server at ${BASE_URL}: ${err.message}`);
    process.exit(1);
  }

  // Test 1: CSC366 (5 seats, 1 taken) -> 50 simultaneous paid sem 6 students -> exactly 4 succeed
  console.log('Running Test 1: CSC366...');
  seedDatabase({ silent: true });
  const csc366 = db.prepare("SELECT * FROM courses WHERE code = 'CSC366'").get();
  const students1 = get50PaidSem6StudentsForCourse(csc366.id, csc366.creditHours);
  const res1 = await runBurst(csc366.id, students1);
  const csc366After = db.prepare('SELECT totalSeats, enrolledCount FROM courses WHERE id = ?').get(csc366.id);

  // Test 2: Fresh 5-seat course with 50 simultaneous requests -> exactly 5 succeed
  console.log('Running Test 2: Fresh 5-seat course LT-500...');
  seedDatabase({ silent: true });
  const freshIns = db
    .prepare(
      `INSERT INTO courses (code, title, creditHours, semester, department, totalSeats, enrolledCount)
       VALUES ('LT-500', 'Fresh 5-Seat Load Test Course', 3, 6, 'Computing', 5, 0)`
    )
    .run();
  const freshCourseId = Number(freshIns.lastInsertRowid);
  const students2 = get50PaidSem6StudentsForCourse(freshCourseId, 3);
  const res2 = await runBurst(freshCourseId, students2);
  const freshAfter = db.prepare('SELECT totalSeats, enrolledCount FROM courses WHERE id = ?').get(freshCourseId);

  // Test 3: CSC363 (3 seats, 2 taken) -> 50 simultaneous requests -> exactly 1 succeeds
  console.log('Running Test 3: CSC363...');
  seedDatabase({ silent: true });
  const csc363 = db.prepare("SELECT * FROM courses WHERE code = 'CSC363'").get();
  const students3 = get50PaidSem6StudentsForCourse(csc363.id, csc363.creditHours);
  const res3 = await runBurst(csc363.id, students3);
  const csc363After = db.prepare('SELECT totalSeats, enrolledCount FROM courses WHERE id = ?').get(csc363.id);

  // Restore clean seed after load tests
  seedDatabase({ silent: true });

  const report = [
    {
      test: '1. CSC366 (5 seats, 1 taken, 50 simultaneous paid sem 6 students)',
      expectedSucceeded: 4,
      succeeded: res1.succeeded,
      rejectedCourseFull: res1.courseFull,
      rateLimited: res1.rateLimited,
      unexpectedErrors: res1.other.length,
      dbEnrolledAfter: `${csc366After.enrolledCount}/${csc366After.totalSeats}`,
      durationMs: res1.durationMs,
    },
    {
      test: '2. Fresh 5-seat course LT-500 (5 seats, 0 taken, 50 simultaneous requests)',
      expectedSucceeded: 5,
      succeeded: res2.succeeded,
      rejectedCourseFull: res2.courseFull,
      rateLimited: res2.rateLimited,
      unexpectedErrors: res2.other.length,
      dbEnrolledAfter: `${freshAfter.enrolledCount}/${freshAfter.totalSeats}`,
      durationMs: res2.durationMs,
    },
    {
      test: '3. CSC363 (3 seats, 2 taken, 50 simultaneous requests)',
      expectedSucceeded: 1,
      succeeded: res3.succeeded,
      rejectedCourseFull: res3.courseFull,
      rateLimited: res3.rateLimited,
      unexpectedErrors: res3.other.length,
      dbEnrolledAfter: `${csc363After.enrolledCount}/${csc363After.totalSeats}`,
      durationMs: res3.durationMs,
    },
  ];

  console.log('\n=== Concurrency Load Test Results ===');
  console.log(JSON.stringify(report, null, 2));

  const allPassed =
    res1.succeeded === 4 &&
    res1.rateLimited === 0 &&
    csc366After.enrolledCount === 5 &&
    res2.succeeded === 5 &&
    res2.rateLimited === 0 &&
    freshAfter.enrolledCount === 5 &&
    res3.succeeded === 1 &&
    res3.rateLimited === 0 &&
    csc363After.enrolledCount === 3;

  if (!allPassed || res1.other.length || res2.other.length || res3.other.length) {
    console.error('Unexpected errors:', JSON.stringify({ r1: res1.other, r2: res2.other, r3: res3.other }));
    process.exit(1);
  }

  console.log('PASS: All 3 concurrent registration load tests matched exact seat limits with 0 rate-limit errors.');
}

runAllLoadTests();
