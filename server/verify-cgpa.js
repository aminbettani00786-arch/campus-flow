import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import db from './db.js';
import { getJwtSecret } from './middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:5000';

const expectedList = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'seed-data/expected_cgpa.json'), 'utf8')
);

async function main() {
  const secret = getJwtSecret();
  const usersByRoll = new Map(
    db
      .prepare("SELECT id, name, rollNumber, email, role, semester, department, program, isDefaulter FROM users WHERE role = 'student'")
      .all()
      .map((u) => [u.rollNumber, u])
  );

  let matched = 0;
  const mismatches = [];

  for (const item of expectedList) {
    const user = usersByRoll.get(item.rollNumber);
    assert.ok(user, `Missing seeded user ${item.rollNumber}`);

    const token = jwt.sign(
      {
        id: user.id,
        name: user.name,
        rollNumber: user.rollNumber,
        email: user.email,
        role: user.role,
        semester: user.semester,
        department: user.department,
        program: user.program,
        isDefaulter: Boolean(user.isDefaulter),
      },
      secret,
      { expiresIn: '1h' }
    );

    const res = await fetch(`${BASE_URL}/api/results/cgpa`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(res.status, 200, `CGPA request failed for ${item.rollNumber}`);
    const body = await res.json();

    if (body.cgpa === item.expectedCGPA) {
      matched++;
    } else {
      mismatches.push({
        rollNumber: item.rollNumber,
        computedCGPA: body.cgpa,
        expectedCGPA: item.expectedCGPA,
      });
    }
  }

  console.log('\n=== CGPA Verification Against expected_cgpa.json ===');
  console.log(`Matched: ${matched} / ${expectedList.length} students`);
  if (mismatches.length > 0) {
    console.error('Mismatches:', mismatches.slice(0, 10));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('CGPA verification failed:', err);
  process.exit(1);
});
