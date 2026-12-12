import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db, { initSchema } from './db.js';
import { getJwtSecret } from './middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

for (const envPath of [path.resolve(__dirname, '../.env'), path.resolve(__dirname, '.env')]) {
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  }
}

initSchema(db);

const PORT = Number(process.env.PORT) || 5000;
const BASE_URL = process.env.LOADTEST_URL || `http://127.0.0.1:${PORT}`;

function setupLoadTestData() {
  const passwordHash = bcrypt.hashSync('password123', 10);
  const nowIso = new Date().toISOString();
  const futureIso = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const pastIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  return db.transaction(() => {
    // Clean up any prior loadtest data so script is repeatable
    db.prepare("DELETE FROM courses WHERE code = 'LT-500'").run();
    db.prepare("DELETE FROM users WHERE rollNumber LIKE 'LT-2026-%'").run();

    // Ensure an open registration window exists for semester 4
    const openWindow = db
      .prepare(
        'SELECT id FROM registrationWindows WHERE semester = 4 AND isOpen = 1 AND startTime <= ? AND endTime >= ?'
      )
      .get(nowIso, nowIso);

    if (!openWindow) {
      db.prepare(
        'INSERT INTO registrationWindows (semester, startTime, endTime, isOpen) VALUES (4, ?, ?, 1)'
      ).run(pastIso, futureIso);
    }

    // Create a 5-seat course
    const courseRes = db
      .prepare(
        `INSERT INTO courses (code, title, creditHours, semester, department, totalSeats, enrolledCount)
         VALUES ('LT-500', 'Concurrency Load Test Course', 3, 4, 'Computer Science', 5, 0)`
      )
      .run();
    const courseId = Number(courseRes.lastInsertRowid);

    const insertUser = db.prepare(
      `INSERT INTO users (name, rollNumber, email, passwordHash, role, semester, department, isDefaulter)
       VALUES (?, ?, ?, ?, 'student', 4, 'Computer Science', 0)`
    );
    const insertChallan = db.prepare(
      `INSERT INTO challans (challanNumber, student, amount, dueDate, status, paidAt, verificationCode)
       VALUES (?, ?, 48500, ?, 'paid', ?, ?)`
    );

    const students = [];
    const secret = getJwtSecret();

    for (let i = 1; i <= 50; i++) {
      const pad = String(i).padStart(3, '0');
      const rollNumber = `LT-2026-${pad}`;
      const email = `loadtest${i}@cit.edu.pk`;
      const name = `LoadTest Student ${pad}`;
      const userRes = insertUser.run(name, rollNumber, email, passwordHash);
      const userId = Number(userRes.lastInsertRowid);

      insertChallan.run(
        `CH-LT-${pad}`,
        userId,
        futureIso.slice(0, 10),
        nowIso,
        `VER-LT-${pad}`
      );

      const token = jwt.sign(
        {
          id: userId,
          name,
          rollNumber,
          email,
          role: 'student',
          semester: 4,
          department: 'Computer Science',
          isDefaulter: false,
        },
        secret,
        { expiresIn: '1h' }
      );

      students.push({ id: userId, rollNumber, token });
    }

    return { courseId, students };
  })();
}

async function runLoadTest() {
  try {
    const healthRes = await fetch(`${BASE_URL}/api/health`);
    if (!healthRes.ok) {
      throw new Error(`Health check failed with status ${healthRes.status}`);
    }
  } catch (err) {
    console.error(`Cannot reach server at ${BASE_URL}: ${err.message}`);
    process.exit(1);
  }

  const { courseId, students } = setupLoadTestData();
  const startedAt = performance.now();

  const responses = await Promise.all(
    students.map(async (student) => {
      const res = await fetch(`${BASE_URL}/api/registrations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${student.token}`,
        },
        body: JSON.stringify({ courseId }),
      });
      const body = await res.json().catch(() => ({}));
      return { status: res.status, ok: res.ok, body };
    })
  );

  const durationMs = Number((performance.now() - startedAt).toFixed(2));
  const succeeded = responses.filter((r) => r.status === 201).length;
  const fullConflict = responses.filter((r) => r.status === 409).length;
  const unexpected = responses.filter((r) => r.status !== 201 && r.status !== 409);

  const courseAfter = db
    .prepare('SELECT code, totalSeats, enrolledCount FROM courses WHERE id = ?')
    .get(courseId);
  const registeredRows = db
    .prepare("SELECT COUNT(*) AS count FROM registrations WHERE course = ? AND status = 'registered'")
    .get(courseId).count;

  console.log('\n=== Concurrency Registration Load Test (50 simultaneous students -> 5 seats) ===');
  console.log(
    JSON.stringify(
      {
        target: `${BASE_URL}/api/registrations`,
        courseId,
        courseCode: courseAfter.code,
        totalSeats: courseAfter.totalSeats,
        totalRequests: students.length,
        succeeded,
        rejectedCourseFull: fullConflict,
        unexpectedErrors: unexpected.length,
        dbEnrolledCount: courseAfter.enrolledCount,
        dbRegisteredRows: registeredRows,
        durationMs,
      },
      null,
      2
    )
  );

  if (unexpected.length > 0) {
    console.error('Unexpected responses:', unexpected.slice(0, 5));
  }

  if (succeeded !== 5 || courseAfter.enrolledCount !== 5 || registeredRows !== 5) {
    console.error('FAILED: Expected exactly 5 successful registrations!');
    process.exit(1);
  }

  console.log(`PASS: Exactly ${succeeded} out of ${students.length} simultaneous requests succeeded.`);
}

runLoadTest();
