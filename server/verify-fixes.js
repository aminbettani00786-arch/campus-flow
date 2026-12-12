import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

async function login(identifier) {
  const res = await api('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password: 'password123' }),
  });
  assert.equal(res.status, 200, `Login failed for ${identifier}`);
  assert.equal(res.raw.includes('passwordHash'), false, 'Login leaked passwordHash');
  return res.body;
}

async function main() {
  const health = await api('/api/health');
  assert.equal(health.status, 200, 'Server must be running on 127.0.0.1:5000');

  const admin = await login('admin@cit.edu.pk');
  const s1 = await login('2024-CS-001');
  const s5 = await login('2024-CS-005');
  const s6 = await login('2024-CS-006');
  const s7 = await login('2024-CS-007');
  const s8 = await login('2024-CS-008');

  // Ensure s7 and s8 pay their seeded challans for course registration tests
  const s7Challan = await api('/api/fees/my-challan', {
    headers: { Authorization: `Bearer ${s7.token}` },
  });
  const s7Pay = await api(`/api/fees/pay/${s7Challan.body.id}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${s7.token}` },
  });
  assert.equal(s7Pay.status, 200);

  const s8Challan = await api('/api/fees/my-challan', {
    headers: { Authorization: `Bearer ${s8.token}` },
  });
  const s8Pay = await api(`/api/fees/pay/${s8Challan.body.id}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${s8.token}` },
  });
  assert.equal(s8Pay.status, 200);

  // 1. Student drops a course and re-registers for it again
  const regFirst = await api('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s7.token}` },
    body: JSON.stringify({ courseId: 6 }), // CS-406
  });
  assert.equal(regFirst.status, 201);
  const dropped = await api(`/api/registrations/${regFirst.body.registration.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${s7.token}` },
  });
  assert.equal(dropped.status, 200);
  const reRegistered = await api('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s7.token}` },
    body: JSON.stringify({ courseId: 6 }),
  });
  assert.equal(reRegistered.status, 201);
  assert.equal(reRegistered.body.registration.id, regFirst.body.registration.id);
  console.log('1. Drop & re-register PASS:', {
    originalRegId: regFirst.body.registration.id,
    reactivatedRegId: reRegistered.body.registration.id,
    status: reRegistered.body.registration.status,
  });

  // 2. Crypto randomBytes for verification codes & challan numbers, never Math.random
  const genChallan = await api('/api/fees/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ studentId: s5.user.id, amount: 15000 }),
  });
  assert.equal(genChallan.status, 201);
  assert.match(genChallan.body.challan.challanNumber, /^CH-\d{4}-[0-9A-F]{8}$/);
  assert.match(s7Pay.body.challan.verificationCode, /^VER-[0-9A-F]{12}$/);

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
    verificationCodeSample: s7Pay.body.challan.verificationCode,
    mathRandomOccurrences: 0,
  });

  // 4. Check no passwordHash or other user's verificationCode in any response
  const meRes = await api('/api/auth/me', {
    headers: { Authorization: `Bearer ${s1.token}` },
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
    `/api/fees/verify/${s7Pay.body.challan.challanNumber}?code=${s7Pay.body.challan.verificationCode}`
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

  // 5. Admin totalSeats update: reject below enrolledCount, auto-promote waitlist in order on increase
  // CS-405 (id=5) has totalSeats=3, enrolledCount=2. Fill last seat with s5, then waitlist s6 and s7 in order.
  const fill5 = await api('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s5.token}` },
    body: JSON.stringify({ courseId: 5 }),
  });
  assert.equal(fill5.status, 201);

  const waitS6 = await api('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s6.token}` },
    body: JSON.stringify({ courseId: 5, joinWaitlist: true }),
  });
  assert.equal(waitS6.status, 201);

  const waitS7 = await api('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s7.token}` },
    body: JSON.stringify({ courseId: 5, joinWaitlist: true }),
  });
  assert.equal(waitS7.status, 201);

  const invalidShrink = await api('/api/courses/5', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ totalSeats: 2 }), // below enrolledCount 3
  });
  assert.equal(invalidShrink.status, 400);

  const expandSeats = await api('/api/courses/5', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ totalSeats: 5 }), // +2 seats -> promotes seeded waitlisted s8 first, then s6 in FIFO order
  });
  assert.equal(expandSeats.status, 200);
  assert.deepEqual(expandSeats.body.promotedStudentIds, [s8.user.id, s6.user.id]);

  const s8Notifs = await api('/api/notifications', {
    headers: { Authorization: `Bearer ${s8.token}` },
  });
  const s6Notifs = await api('/api/notifications', {
    headers: { Authorization: `Bearer ${s6.token}` },
  });
  assert.match(s8Notifs.body.notifications[0]?.message || '', /CS-405/);
  assert.match(s6Notifs.body.notifications[0]?.message || '', /CS-405/);
  console.log('5. Admin totalSeats & waitlist promotion PASS:', {
    rejectBelowEnrolledStatus: invalidShrink.status,
    rejectError: invalidShrink.body.error,
    promotedOrder: expandSeats.body.promotedStudentIds,
    newEnrolledCount: expandSeats.body.course.enrolledCount,
    newTotalSeats: expandSeats.body.course.totalSeats,
  });

  // 6. Double-click Register twice quickly on the same course -> clear "already registered", no DB error
  const [click1, click2] = await Promise.all([
    api('/api/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s8.token}` },
      body: JSON.stringify({ courseId: 8 }), // CS-408
    }),
    api('/api/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s8.token}` },
      body: JSON.stringify({ courseId: 8 }),
    }),
  ]);
  const statuses = [click1.status, click2.status].sort();
  const duplicateClick = click1.status === 409 ? click1 : click2;
  assert.deepEqual(statuses, [201, 409]);
  assert.match(duplicateClick.body.error, /already registered/i);
  console.log('6. Double-click Register PASS:', {
    statuses,
    duplicateMessage: duplicateClick.body.error,
  });

  // 3. Rate limit on GET /api/fees/verify/:challanNumber (20/min) and NO rate limit on /api/registrations
  const verifyBurst = [];
  for (let i = 0; i < 21; i++) {
    verifyBurst.push(await api(`/api/fees/verify/${s7Pay.body.challan.challanNumber}?code=WRONG`));
  }
  const limited = verifyBurst.find((r) => r.status === 429);
  assert.ok(limited, 'Expected 429 rate limit on GET /api/fees/verify after >20 requests/min');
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
