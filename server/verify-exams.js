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

async function login(identifier) {
  const res = await api('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password: 'password123' }),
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
  const admin = await login('admin@cit.edu.pk');
  const teacher = await login('teacher@cit.edu.pk');
  const s1 = await login('2024-CS-001'); // paid, registered in CS-401, CS-402, CS-403, CS-404, CS-408
  const s5 = await login('2024-CS-005'); // paid, registered in CS-403 & CS-406 (NOT CS-408)
  const s7 = await login('2024-CS-007'); // unpaid challan

  // 1. Admin publish on seeded DB catches deliberate clash between CS-401 and CS-402
  const publishWithClash = await api('/api/admin/datesheet/publish', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({}),
  });
  assert.equal(publishWithClash.status, 409);
  assert.ok(publishWithClash.body.clashes.length >= 1);
  console.log('1a. Publish clash check PASS:', {
    status: publishWithClash.status,
    clashCount: publishWithClash.body.clashes.length,
    firstClash: publishWithClash.body.clashes[0].message,
  });

  // 1b. Admin creates an exam with room clash (same room & time as Exam 3: Lab-201) -> 409
  const examsList = await api('/api/admin/exams', {
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  const exam2 = examsList.body.exams.find((e) => e.courseCode === 'CS-402');
  const exam3 = examsList.body.exams.find((e) => e.courseCode === 'CS-403');

  const roomClashCreate = await api('/api/admin/exams', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({
      courseId: 6, // CS-406
      title: 'Conflicting Room Exam',
      type: 'midterm',
      date: exam3.date,
      startTime: exam3.startTime,
      durationMinutes: 60,
      room: exam3.room, // same room Lab-201
      totalMarks: 50,
    }),
  });
  assert.equal(roomClashCreate.status, 409);

  // 1c. Admin creates an exam with student overlap (different room, same date/time as Exam 3 where s1 is registered) -> 409
  const studentClashCreate = await api('/api/admin/exams', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({
      courseId: 4, // CS-404 (s1 is registered in both CS-403 and CS-404)
      title: 'Conflicting Student Exam',
      type: 'midterm',
      date: exam3.date,
      startTime: exam3.startTime,
      durationMinutes: 60,
      room: 'Room-999',
      totalMarks: 50,
    }),
  });
  assert.equal(studentClashCreate.status, 409);
  console.log('1b/c. Room & Student Clash Detection PASS:', {
    roomClashStatus: roomClashCreate.status,
    studentClashStatus: studentClashCreate.status,
    studentClashMsg: studentClashCreate.body.error,
  });

  // 1d. Fix Exam 2 clash, create an unpublished exam, confirm hidden from datesheet/my until published, then publish!
  const fixExam2 = await api(`/api/admin/exams/${exam2.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({
      date: '2026-12-28',
      startTime: '11:00',
      room: 'Hall-C',
    }),
  });
  assert.equal(fixExam2.status, 200);
  assert.equal(fixExam2.body.exam.isRevised, 1);

  const s1NotifsAfterEdit = await api('/api/notifications', {
    headers: { Authorization: `Bearer ${s1.token}` },
  });
  assert.match(s1NotifsAfterEdit.body.notifications[0]?.message || '', /Revised date sheet/);

  const createUnpublished = await api('/api/admin/exams', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({
      courseId: 1, // CS-401
      title: 'CS-401 Extra Quiz',
      type: 'final',
      date: '2026-12-29',
      startTime: '15:00',
      durationMinutes: 45,
      room: 'Room-205',
      totalMarks: 30,
    }),
  });
  assert.equal(createUnpublished.status, 201);
  assert.equal(createUnpublished.body.exam.isDateSheetPublished, 0);

  const dsBeforePublish = await api('/api/exams/datesheet/my', {
    headers: { Authorization: `Bearer ${s1.token}` },
  });
  assert.equal(dsBeforePublish.status, 200);
  assert.equal(
    dsBeforePublish.body.exams.some((e) => e.id === createUnpublished.body.exam.id),
    false,
    'Unpublished exam must stay hidden'
  );

  const publishOk = await api('/api/admin/datesheet/publish', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({}),
  });
  assert.equal(publishOk.status, 200);

  // 2. Personalized datesheet: sorted by date, registered courses only, unpaid student blocked
  const dsAfterPublish = await api('/api/exams/datesheet/my', {
    headers: { Authorization: `Bearer ${s1.token}` },
  });
  assert.equal(dsAfterPublish.body.blocked, false);
  const dates = dsAfterPublish.body.exams.map((e) => e.date);
  const sortedDates = [...dates].sort();
  assert.deepEqual(dates, sortedDates);
  assert.ok(dsAfterPublish.body.exams.some((e) => e.id === createUnpublished.body.exam.id));

  const dsUnpaid = await api('/api/exams/datesheet/my', {
    headers: { Authorization: `Bearer ${s7.token}` },
  });
  assert.equal(dsUnpaid.body.blocked, true);
  assert.equal(dsUnpaid.body.message, 'Exam entry blocked: fee unpaid');
  assert.deepEqual(dsUnpaid.body.exams, []);

  // Delete published exam -> notifies affected students
  const delPublished = await api(`/api/admin/exams/${createUnpublished.body.exam.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  assert.equal(delPublished.status, 200);
  const s1NotifsAfterDelete = await api('/api/notifications', {
    headers: { Authorization: `Bearer ${s1.token}` },
  });
  assert.match(s1NotifsAfterDelete.body.notifications[0]?.message || '', /removed from published date sheet/);
  console.log('2. Personalized Datesheet & Revised/Delete Notifications PASS:', {
    s1PublishedExamCount: dsAfterPublish.body.exams.length,
    sortedDates: dates,
    unpaidBlocked: dsUnpaid.body,
  });

  // 3. Online MCQ Exam creation (>= 10 MCQs required)
  const tooFewMcqs = await api('/api/exams', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${teacher.token}` },
    body: JSON.stringify({
      courseId: 8,
      title: 'Too Few Questions',
      durationMinutes: 30,
      opensAt: new Date(Date.now() - 60_000).toISOString(),
      closesAt: new Date(Date.now() + 3600_000).toISOString(),
      questions: buildTenMcqs().slice(0, 9),
    }),
  });
  assert.equal(tooFewMcqs.status, 400);

  const onlineExamRes = await api('/api/exams', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${teacher.token}` },
    body: JSON.stringify({
      courseId: 8, // CS-408 (s1 is registered, s5 is NOT registered)
      title: 'CS-408 Live Teacher MCQ Exam',
      type: 'midterm',
      durationMinutes: 30,
      opensAt: new Date(Date.now() - 60_000).toISOString(),
      closesAt: new Date(Date.now() + 3600_000).toISOString(),
      questions: buildTenMcqs(),
    }),
  });
  assert.equal(onlineExamRes.status, 201);
  const onlineExamId = onlineExamRes.body.exam.id;
  assert.equal(onlineExamRes.body.exam.totalMarks, 20);

  // 3a. Unpaid student cannot start
  const unpaidStart = await api(`/api/exams/${onlineExamId}/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${s7.token}` },
  });
  assert.equal(unpaidStart.status, 403);
  assert.equal(unpaidStart.body.error, 'Exam entry blocked: fee unpaid');

  // 3b. Unregistered paid student (s5 not in CS-408) cannot start
  const unregisteredStart = await api(`/api/exams/${onlineExamId}/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${s5.token}` },
  });
  assert.equal(unregisteredStart.status, 403);

  // 3c. Registered paid student (s1) starts exam; answer key NEVER exposed
  const s1Start = await api(`/api/exams/${onlineExamId}/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${s1.token}` },
  });
  assert.equal(s1Start.status, 201);
  assert.equal(s1Start.body.resumed, false);
  assert.equal(s1Start.body.questions.length, 10);
  assert.equal(s1Start.raw.includes('correctIndex'), false, 'Answer key must never be exposed');
  assert.equal(s1Start.raw.includes('correctAnswer'), false);

  // 3d. Save partial answers via PATCH /answers, then refresh (call /start again)
  const qList = s1Start.body.questions;
  const partialAnswers = {};
  for (let i = 0; i < 7; i++) {
    partialAnswers[String(qList[i].id)] = i % 4; // 7 correct * 2 marks = 14
  }
  const savePatch = await api(`/api/exams/${onlineExamId}/answers`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s1.token}` },
    body: JSON.stringify({ answers: partialAnswers }),
  });
  assert.equal(savePatch.status, 200);

  const s1Refresh = await api(`/api/exams/${onlineExamId}/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${s1.token}` },
  });
  assert.equal(s1Refresh.status, 200);
  assert.equal(s1Refresh.body.resumed, true);
  assert.deepEqual(s1Refresh.body.answers, partialAnswers);
  assert.ok(s1Refresh.body.remainingSeconds > 0);
  assert.equal(s1Refresh.raw.includes('correctIndex'), false);

  // 3e. Submit within deadline -> graded score = 14/20
  const s1Submit = await api(`/api/exams/${onlineExamId}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s1.token}` },
    body: JSON.stringify({}),
  });
  assert.equal(s1Submit.status, 200);
  assert.equal(s1Submit.body.status, 'submitted');
  assert.equal(s1Submit.body.score, 14);
  assert.equal(s1Submit.body.totalMarks, 20);

  // 3f. Second attempt rejected -> 409
  const s1SecondAttempt = await api(`/api/exams/${onlineExamId}/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${s1.token}` },
  });
  assert.equal(s1SecondAttempt.status, 409);

  // 3g. Late submit test: create exam closing in 1.5s, student s2 starts and saves 5 correct answers, wait 2s, then submit -> rejected + auto_submitted!
  const s2 = await login('2024-CS-002'); // registered in CS-408
  const shortExamRes = await api('/api/exams', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({
      courseId: 8,
      title: 'Short Window Expiry Test Exam',
      type: 'midterm',
      durationMinutes: 10,
      opensAt: new Date(Date.now() - 5_000).toISOString(),
      closesAt: new Date(Date.now() + 1_500).toISOString(),
      questions: buildTenMcqs(),
    }),
  });
  assert.equal(shortExamRes.status, 201);
  const shortExamId = shortExamRes.body.exam.id;

  const s2Start = await api(`/api/exams/${shortExamId}/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${s2.token}` },
  });
  assert.equal(s2Start.status, 201);

  const s2Answers = {};
  for (let i = 0; i < 5; i++) {
    s2Answers[String(s2Start.body.questions[i].id)] = i % 4; // 5 correct * 2 = 10 marks
  }
  const s2Save = await api(`/api/exams/${shortExamId}/answers`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s2.token}` },
    body: JSON.stringify({ answers: s2Answers }),
  });
  assert.equal(s2Save.status, 200);

  await new Promise((r) => setTimeout(r, 2000));

  const lateSubmit = await api(`/api/exams/${shortExamId}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s2.token}` },
    body: JSON.stringify({}),
  });
  assert.equal(lateSubmit.status, 400);
  assert.equal(lateSubmit.body.status, 'auto_submitted');
  assert.equal(lateSubmit.body.score, 10);

  console.log('3. Online Exam Cases PASS:', {
    unpaidStart: { status: unpaidStart.status, error: unpaidStart.body.error },
    unregisteredStart: { status: unregisteredStart.status, error: unregisteredStart.body.error },
    answerKeyExposed: false,
    refreshResumed: {
      resumed: s1Refresh.body.resumed,
      savedCount: Object.keys(s1Refresh.body.answers).length,
      remainingSeconds: s1Refresh.body.remainingSeconds,
    },
    submittedScore: `${s1Submit.body.score}/${s1Submit.body.totalMarks}`,
    secondAttemptStatus: s1SecondAttempt.status,
    lateSubmit: {
      status: lateSubmit.status,
      attemptStatus: lateSubmit.body.status,
      autoGradedScore: lateSubmit.body.score,
      error: lateSubmit.body.error,
    },
  });
}

main().catch((err) => {
  console.error('Exam verification failed:', err);
  process.exit(1);
});
