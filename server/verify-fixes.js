import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import db from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:5000';

async function api(endpoint, options = {}) {
  const res = await fetch(`${BASE_URL}${endpoint}`, options);
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { status: res.status, ok: res.ok, body, raw: text };
}

async function login(identifier, password = 'Student@123') {
  const res = await api('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password }),
  });
  assert.equal(res.status, 200, `Login failed for ${identifier}`);
  assert.equal(res.raw.includes('passwordHash'), false, 'Login leaked passwordHash');
  return res.body;
}

async function main() {
  const health = await api('/api/health');
  assert.equal(health.status, 200, 'Server must be running on 127.0.0.1:5000');

  const admin = await login('ADMIN-001', 'Admin@123');
  const sPaid1 = await login('FA24-BAI-003'); // Sem 6, paid
  const sPaid2 = await login('FA24-BAI-005'); // Sem 6, paid
  const sPaid3 = await login('FA24-BAI-006'); // Sem 6, paid
  const sUnpaid = await login('FA24-BAI-004'); // Sem 6, generated (unpaid)
  const s17Cr = await login('FA24-BAI-002'); // Sem 6, 17 credit hours
  const sSem4 = await login('FA25-BCS-001'); // Sem 4, window closed

  const coursesRes = await api('/api/courses?limit=50', {
    headers: { Authorization: `Bearer ${sPaid1.token}` },
  });
  const csc363 = coursesRes.body.courses.find((c) => c.code === 'CSC363'); // 3 seats, 2 taken
  const csc361 = coursesRes.body.courses.find((c) => c.code === 'CSC361'); // large course

  // Check closed window & 18-credit limit & slot enforcement
  const sem4Courses = await api('/api/courses?limit=50', {
    headers: { Authorization: `Bearer ${sSem4.token}` },
  });
  const sem4Reg = await api('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sSem4.token}` },
    body: JSON.stringify({ courseId: sem4Courses.body.courses[0].id }),
  });
  assert.equal(sem4Reg.status, 403);

  const over18 = await api('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s17Cr.token}` },
    body: JSON.stringify({ courseId: csc363.id }),
  });
  assert.equal(over18.status, 400);

  // Test slotStart enforcement: temporarily push sPaid3's slotStart into the future
  const origSlot = db.prepare('SELECT slotStart, slotEnd FROM registrationSlots WHERE student = ?').get(sPaid3.user.id);
  const futureSlot = new Date(Date.now() + 3600_000).toISOString();
  db.prepare('UPDATE registrationSlots SET slotStart = ? WHERE student = ?').run(futureSlot, sPaid3.user.id);
  const beforeSlot = await api('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sPaid3.token}` },
    body: JSON.stringify({ courseId: csc361.id }),
  });
  assert.equal(beforeSlot.status, 403);
  assert.match(beforeSlot.body.error, /slot opens at/i);
  // Restore slot
  db.prepare('UPDATE registrationSlots SET slotStart = ? WHERE student = ?').run(origSlot.slotStart, sPaid3.user.id);

  // 1. Student drops a course and re-registers for it again
  const regFirst = await api('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sPaid1.token}` },
    body: JSON.stringify({ courseId: csc361.id }),
  });
  assert.equal(regFirst.status, 201);
  const dropped = await api(`/api/registrations/${regFirst.body.registration.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${sPaid1.token}` },
  });
  assert.equal(dropped.status, 200);
  const reRegistered = await api('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sPaid1.token}` },
    body: JSON.stringify({ courseId: csc361.id }),
  });
  assert.equal(reRegistered.status, 201);
  assert.equal(reRegistered.body.registration.id, regFirst.body.registration.id);
  console.log('1. Drop & re-register PASS:', {
    originalRegId: regFirst.body.registration.id,
    reactivatedRegId: reRegistered.body.registration.id,
    slotCheckMsg: beforeSlot.body.error,
  });

  // 2. Crypto randomBytes for verification codes & challan numbers, never Math.random
  const sUnpaidChallan = await api('/api/fees/my-challan', {
    headers: { Authorization: `Bearer ${sUnpaid.token}` },
  });
  const payUnpaid = await api(`/api/fees/pay/${sUnpaidChallan.body.id}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${sUnpaid.token}` },
  });
  assert.equal(payUnpaid.status, 200);
  assert.match(payUnpaid.body.challan.verificationCode, /^VER-[0-9A-F]{12}$/);

  const genChallan = await api('/api/fees/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ studentId: sPaid1.user.id, amount: 15000 }),
  });
  assert.equal(genChallan.status, 201);
  assert.match(genChallan.body.challan.challanNumber, /^CH-\d{4}-[0-9A-F]{8}$/);

  const serverFiles = [
    'index.js',
    'seed.js',
    'loadtest.js',
    'routes/auth.js',
    'routes/fees.js',
    'routes/courses.js',
    'routes/registrations.js',
  ];
  for (const rel of serverFiles) {
    const content = fs.readFileSync(path.join(__dirname, rel), 'utf8');
    assert.equal(content.includes('Math.random'), false, `Found Math.random in ${rel}`);
  }
  console.log('2. Crypto randomBytes PASS:', {
    generatedChallan: genChallan.body.challan.challanNumber,
    verificationCodeSample: payUnpaid.body.challan.verificationCode,
    mathRandomOccurrences: 0,
  });

  // 4. Check no passwordHash or other user's verificationCode in any response
  const meRes = await api('/api/auth/me', {
    headers: { Authorization: `Bearer ${sPaid1.token}` },
  });
  const adminChallans = await api('/api/fees?status=paid&limit=20', {
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  const adminReject = await api(`/api/fees/${genChallan.body.challan.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ status: 'rejected' }),
  });
  const verifyRes = await api(
    `/api/fees/verify/${payUnpaid.body.challan.challanNumber}?code=${payUnpaid.body.challan.verificationCode}`
  );
  assert.equal(meRes.raw.includes('passwordHash'), false);
  assert.equal(adminChallans.raw.includes('passwordHash'), false);
  assert.equal(adminChallans.raw.includes('verificationCode'), false);
  assert.equal(adminReject.raw.includes('verificationCode'), false);
  assert.equal(genChallan.raw.includes('verificationCode'), false);
  assert.equal(verifyRes.raw.includes('verificationCode'), false);
  assert.deepEqual(verifyRes.body, { genuine: true, status: 'paid' });
  console.log('4. Privacy/No-leak PASS:', {
    passwordHashExposed: false,
    otherVerificationCodeExposed: false,
    verifyResponse: verifyRes.body,
  });

  // 5. Admin totalSeats update on CSC363 (3 seats, 2 taken)
  const fillCsc363 = await api('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sPaid1.token}` },
    body: JSON.stringify({ courseId: csc363.id }),
  });
  assert.equal(fillCsc363.status, 201);

  const wait1 = await api('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sPaid2.token}` },
    body: JSON.stringify({ courseId: csc363.id, joinWaitlist: true }),
  });
  assert.equal(wait1.status, 201);

  const wait2 = await api('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sPaid3.token}` },
    body: JSON.stringify({ courseId: csc363.id, joinWaitlist: true }),
  });
  assert.equal(wait2.status, 201);

  const invalidShrink = await api(`/api/courses/${csc363.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ totalSeats: 2 }), // below enrolledCount 3
  });
  assert.equal(invalidShrink.status, 400);

  const expandSeats = await api(`/api/courses/${csc363.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ totalSeats: 5 }), // promotes sPaid2 and sPaid3 in FIFO order
  });
  assert.equal(expandSeats.status, 200);
  assert.deepEqual(expandSeats.body.promotedStudentIds, [sPaid2.user.id, sPaid3.user.id]);
  console.log('5. Admin totalSeats & waitlist promotion PASS:', {
    rejectBelowEnrolledStatus: invalidShrink.status,
    promotedOrder: expandSeats.body.promotedStudentIds,
    newTotalSeats: expandSeats.body.course.totalSeats,
  });

  // 6. Double-click Register twice quickly on same course
  const csc365 = coursesRes.body.courses.find((c) => c.code === 'CSC365');
  const [click1, click2] = await Promise.all([
    api('/api/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sPaid2.token}` },
      body: JSON.stringify({ courseId: csc365.id }),
    }),
    api('/api/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sPaid2.token}` },
      body: JSON.stringify({ courseId: csc365.id }),
    }),
  ]);
  const statuses = [click1.status, click2.status].sort();
  const dup = click1.status === 409 ? click1 : click2;
  assert.deepEqual(statuses, [201, 409]);
  assert.match(dup.body.error, /already registered/i);
  console.log('6. Double-click Register PASS:', {
    statuses,
    duplicateMessage: dup.body.error,
  });

  // 3. Rate limit on GET /api/fees/verify (max 25/min)
  const verifyBurst = [];
  for (let i = 0; i < 26; i++) {
    verifyBurst.push(await api(`/api/fees/verify/${payUnpaid.body.challan.challanNumber}?code=WRONG`));
  }
  const limited = verifyBurst.find((r) => r.status === 429);
  assert.ok(limited, 'Expected 429 rate limit on GET /api/fees/verify after >25 requests/min');
  console.log('3. Verify rate limit PASS:', {
    totalRequests: verifyBurst.length,
    rateLimitedStatus: limited.status,
    friendlyMessage: limited.body.error,
  });
}

main().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
