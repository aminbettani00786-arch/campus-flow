import assert from 'node:assert/strict';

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
  return res.body;
}

function buildTenMcqs() {
  return Array.from({ length: 10 }, (_, idx) => ({
    text: `MCQ Question ${idx + 1}`,
    options: ['Option A', 'Option B', 'Option C', 'Option D'],
    correctIndex: idx % 4,
    marks: 2,
  }));
}

async function main() {
  const admin = await login('ADMIN-001', 'Admin@123');
  const teacher = await login('TCH-001', 'Teacher@123');
  const sHappy = await login('FA24-BCS-001'); // Sem 6 paid, registered in CSC361 & CSC362
  const sOther = await login('FA24-BSE-001'); // Sem 6 paid, registered in CSC363 only
  const sUnpaid = await login('FA24-BCS-003'); // Sem 6 unpaid

  // 1. Publish on seeded date sheet catches deliberate clashes (CSC241+CSC361 in LH-2, CSC362+CSC365 in Sem 6)
  const publishWithClashes = await api('/api/admin/datesheet/publish', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({}),
  });
  assert.equal(publishWithClashes.status, 409);
  assert.ok(publishWithClashes.body.clashes.length >= 2);
  console.log('1a. Seeded Date Sheet Clash Detection PASS:', {
    status: publishWithClashes.status,
    clashCount: publishWithClashes.body.clashes.length,
    clashes: publishWithClashes.body.clashes.map((c) => c.message),
  });

  // 1b. Resolve both deliberate clashes (move CSC361 and CSC365 to clash-free dates/rooms)
  const adminExams = await api('/api/admin/exams', {
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  const ds361 = adminExams.body.exams.find((e) => e.courseCode === 'CSC361' && !e.opensAt);
  const ds365 = adminExams.body.exams.find((e) => e.courseCode === 'CSC365' && !e.opensAt);
  assert.ok(ds361 && ds365);

  // Attempting to move CSC361 onto another occupied room/slot fails with 409
  const ds362 = adminExams.body.exams.find((e) => e.courseCode === 'CSC362' && !e.opensAt);
  const badEdit = await api(`/api/admin/exams/${ds361.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ date: ds362.date, startTime: ds362.startTime, room: ds362.room }),
  });
  assert.equal(badEdit.status, 409);

  // Move CSC361 & CSC365 to free slots
  const fix361 = await api(`/api/admin/exams/${ds361.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ date: '2027-05-16', startTime: '09:00', room: 'LH-2' }),
  });
  assert.equal(fix361.status, 200);

  const fix365 = await api(`/api/admin/exams/${ds365.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ date: '2027-05-17', startTime: '09:00', room: 'LH-3' }),
  });
  assert.equal(fix365.status, 200);

  // Before publishing, datesheet/my must return empty
  const dsBeforePublish = await api('/api/exams/datesheet/my', {
    headers: { Authorization: `Bearer ${sHappy.token}` },
  });
  assert.equal(dsBeforePublish.status, 200);
  assert.equal(dsBeforePublish.body.exams.length, 0);

  // Publish now succeeds!
  const publishOk = await api('/api/admin/datesheet/publish', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({}),
  });
  assert.equal(publishOk.status, 200);

  // Editing a published exam sets isRevised = 1 and creates notification
  const editPublished = await api(`/api/admin/exams/${ds361.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ date: '2027-05-18', startTime: '09:00', room: 'LH-4' }),
  });
  assert.equal(editPublished.status, 200);
  assert.equal(editPublished.body.exam.isRevised, 1);

  const sHappyNotifs = await api('/api/notifications', {
    headers: { Authorization: `Bearer ${sHappy.token}` },
  });
  assert.match(sHappyNotifs.body.notifications[0]?.message || '', /Revised date sheet/);

  // 2. Personalized datesheet sorted by date, unpaid blocked
  const dsHappy = await api('/api/exams/datesheet/my', {
    headers: { Authorization: `Bearer ${sHappy.token}` },
  });
  assert.equal(dsHappy.body.blocked, false);
  assert.deepEqual(
    dsHappy.body.exams.map((e) => e.courseCode),
    ['CSC362', 'CSC361']
  );

  const dsUnpaid = await api('/api/exams/datesheet/my', {
    headers: { Authorization: `Bearer ${sUnpaid.token}` },
  });
  assert.equal(dsUnpaid.body.blocked, true);
  assert.equal(dsUnpaid.body.message, 'Exam entry blocked: fee unpaid');
  console.log('2. Date Sheet Publish, Revised & Personalized View PASS:', {
    publishedCount: publishOk.body.publishedCount,
    happyStudentDatesheet: dsHappy.body.exams.map((e) => `${e.courseCode}@${e.date}`),
    unpaidBlocked: dsUnpaid.body,
  });

  // 3. Seeded online_exams: CSC361 (open now), CSC362 (opens tomorrow), CSC241 (closed)
  const onlineList = await api('/api/exams/online', {
    headers: { Authorization: `Bearer ${sHappy.token}` },
  });
  assert.equal(onlineList.status, 200);
  assert.equal(onlineList.raw.includes('correctIndex'), false);

  const q361 = onlineList.body.exams.find((e) => e.courseCode === 'CSC361');
  const q362 = onlineList.body.exams.find((e) => e.courseCode === 'CSC362');
  const q241 = onlineList.body.exams.find((e) => e.courseCode === 'CSC241');

  // CSC362 opens tomorrow -> start rejected
  const startFuture = await api(`/api/exams/${q362.id}/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${sHappy.token}` },
  });
  assert.equal(startFuture.status, 403);

  // CSC241 already ended -> start rejected (note: even if registered, or check window)
  const startEnded = await api(`/api/exams/${q241.id}/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${sHappy.token}` },
  });
  assert.equal(startEnded.status, 403);

  // Unpaid student cannot start CSC361
  const unpaidStart = await api(`/api/exams/${q361.id}/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${sUnpaid.token}` },
  });
  assert.equal(unpaidStart.status, 403);
  assert.equal(unpaidStart.body.error, 'Exam entry blocked: fee unpaid');

  // Unregistered paid student (sOther) cannot start CSC361
  const unregStart = await api(`/api/exams/${q361.id}/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${sOther.token}` },
  });
  assert.equal(unregStart.status, 403);

  // Happy student starts CSC361 quiz; answer key NEVER exposed
  const start361 = await api(`/api/exams/${q361.id}/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${sHappy.token}` },
  });
  assert.equal(start361.status, 201);
  assert.equal(start361.body.questions.length, 10);
  assert.equal(start361.raw.includes('correctIndex'), false);

  // Save partial answers & resume mid-exam (correct indices for CSC361 Q1..Q5: 1, 2, 1, 2, 1)
  const qs = start361.body.questions;
  const partialAnswers = {
    [String(qs[0].id)]: 1,
    [String(qs[1].id)]: 2,
    [String(qs[2].id)]: 1,
    [String(qs[3].id)]: 2,
    [String(qs[4].id)]: 1,
  };
  const patchAns = await api(`/api/exams/${q361.id}/answers`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sHappy.token}` },
    body: JSON.stringify({ answers: partialAnswers }),
  });
  assert.equal(patchAns.status, 200);

  const resume361 = await api(`/api/exams/${q361.id}/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${sHappy.token}` },
  });
  assert.equal(resume361.status, 200);
  assert.equal(resume361.body.resumed, true);
  assert.deepEqual(resume361.body.answers, partialAnswers);
  assert.equal(resume361.raw.includes('correctIndex'), false);

  // Submit & grade (5/10)
  const submit361 = await api(`/api/exams/${q361.id}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sHappy.token}` },
    body: JSON.stringify({}),
  });
  assert.equal(submit361.status, 200);
  assert.equal(submit361.body.score, 5);

  // Second attempt rejected
  const secondAttempt = await api(`/api/exams/${q361.id}/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${sHappy.token}` },
  });
  assert.equal(secondAttempt.status, 409);

  // Late submit auto-submission test
  const shortQuiz = await api('/api/exams', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${teacher.token}` },
    body: JSON.stringify({
      courseId: ds361.course,
      title: 'Short Expiry Quiz',
      type: 'quiz',
      durationMinutes: 10,
      opensAt: new Date(Date.now() - 5000).toISOString(),
      closesAt: new Date(Date.now() + 1500).toISOString(),
      questions: buildTenMcqs(),
    }),
  });
  assert.equal(shortQuiz.status, 201);
  const shortId = shortQuiz.body.exam.id;

  const shortStart = await api(`/api/exams/${shortId}/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${sHappy.token}` },
  });
  assert.equal(shortStart.status, 201);

  const shortAns = {};
  for (let i = 0; i < 4; i++) {
    shortAns[String(shortStart.body.questions[i].id)] = i % 4; // 4 * 2 = 8 marks
  }
  await api(`/api/exams/${shortId}/answers`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sHappy.token}` },
    body: JSON.stringify({ answers: shortAns }),
  });

  await new Promise((r) => setTimeout(r, 2000));

  const lateSubmit = await api(`/api/exams/${shortId}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sHappy.token}` },
    body: JSON.stringify({}),
  });
  assert.equal(lateSubmit.status, 400);
  assert.equal(lateSubmit.body.status, 'auto_submitted');
  assert.equal(lateSubmit.body.score, 8);

  console.log('3. Online Exams & Seeded Quizzes PASS:', {
    csc362FutureStartStatus: startFuture.status,
    csc241EndedStartStatus: startEnded.status,
    unpaidStartStatus: unpaidStart.status,
    unregStartStatus: unregStart.status,
    answerKeyExposed: false,
    resumedMidExam: resume361.body.resumed,
    submittedScore: `${submit361.body.score}/${submit361.body.totalMarks}`,
    secondAttemptStatus: secondAttempt.status,
    lateSubmit: { status: lateSubmit.status, attemptStatus: lateSubmit.body.status, score: lateSubmit.body.score },
  });
}

main().catch((err) => {
  console.error('Exam verification failed:', err);
  process.exit(1);
});
