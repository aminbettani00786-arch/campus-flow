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
  return { status: res.status, ok: res.ok, body, raw: text, headers: res.headers };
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

function makeMcqs(count = 10, marks = 2) {
  return Array.from({ length: count }, (_, idx) => ({
    text: `Question ${idx + 1}`,
    options: ['A', 'B', 'C', 'D'],
    correctIndex: 0,
    marks,
  }));
}

async function submitMcqExam(token, examId, correctCount) {
  const start = await api(`/api/exams/${examId}/start`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(start.status, 201);
  const answers = {};
  start.body.questions.forEach((q, idx) => {
    answers[String(q.id)] = idx < correctCount ? 0 : 1;
  });
  const submit = await api(`/api/exams/${examId}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ answers }),
  });
  assert.equal(submit.status, 200);
  return submit.body;
}

async function main() {
  const admin = await login('ADMIN-001', 'Admin@123');
  const teacher = await login('TCH-001', 'Teacher@123');
  const sHappy = await login('FA24-BCS-001'); // Sem 6, registered in CSC361 & CSC362
  const s17 = await login('FA24-BAI-002'); // Sem 6, registered in CSC361 & CSC362
  const sFresh = await login('FA24-BAI-003'); // Sem 6, paid

  // 1. Verify official 9-grade scale + history + new published exam result combined
  const cgpaBeforeNewExam = await api('/api/results/cgpa', {
    headers: { Authorization: `Bearer ${sHappy.token}` },
  });
  assert.equal(cgpaBeforeNewExam.status, 200);
  assert.equal(cgpaBeforeNewExam.body.gradingScale.length, 9);
  const oldCgpa = cgpaBeforeNewExam.body.cgpa;

  // Create a 10-MCQ exam for CSC361 (3 credits), sHappy gets 8/10 (80% -> A- 3.67), s17 gets 6/10 (60% -> C+ 2.33)
  const opensAt = new Date(Date.now() - 60_000).toISOString();
  const closesAt = new Date(Date.now() + 3600_000).toISOString();
  const coursesRes = await api('/api/courses?limit=50', {
    headers: { Authorization: `Bearer ${sHappy.token}` },
  });
  const csc361 = coursesRes.body.courses.find((c) => c.code === 'CSC361');

  const newExam = await api('/api/exams', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${teacher.token}` },
    body: JSON.stringify({
      courseId: csc361.id,
      title: 'CSC361 Term Exam',
      type: 'final',
      durationMinutes: 30,
      opensAt,
      closesAt,
      questions: makeMcqs(10, 2),
    }),
  });
  assert.equal(newExam.status, 201);

  await submitMcqExam(sHappy.token, newExam.body.exam.id, 8); // 16/20 = 80% -> A- (3.67)
  await submitMcqExam(s17.token, newExam.body.exam.id, 6); // 12/20 = 60% -> C+ (2.33)

  const pub = await api('/api/admin/results/publish', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ examId: newExam.body.exam.id }),
  });
  assert.equal(pub.status, 200);
  assert.equal(pub.body.publishedCount, 2);

  const sHappyResults = await api('/api/results/my', {
    headers: { Authorization: `Bearer ${sHappy.token}` },
  });
  const newResRow = sHappyResults.body.results.find((r) => r.examId === newExam.body.exam.id);
  assert.equal(newResRow.grade, 'A-');
  assert.equal(newResRow.gradePoints, 3.67);

  const cgpaAfterNewExam = await api('/api/results/cgpa', {
    headers: { Authorization: `Bearer ${sHappy.token}` },
  });
  assert.equal(cgpaAfterNewExam.body.totalCredits, cgpaBeforeNewExam.body.totalCredits + csc361.creditHours);

  // Correct sHappy's marks from 16 (80% A-) to 18 (90% A 4.0) and verify CGPA updates on read
  const fixMark = await api(`/api/admin/results/${newResRow.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ marks: 18 }),
  });
  assert.equal(fixMark.status, 200);
  assert.equal(fixMark.body.result.grade, 'A');

  const cgpaAfterFix = await api('/api/results/cgpa', {
    headers: { Authorization: `Bearer ${sHappy.token}` },
  });
  assert.ok(cgpaAfterFix.body.cgpa >= cgpaAfterNewExam.body.cgpa);
  console.log('1. Official 9-Grade Scale, History + Exam CGPA PASS:', {
    oldCgpa,
    cgpaAfterNewExam: cgpaAfterNewExam.body.cgpa,
    cgpaAfterMarkCorrection: cgpaAfterFix.body.cgpa,
    scaleGrades: cgpaAfterFix.body.gradingScale.map((g) => g.grade),
  });

  // 2. Admin results analytics & CSV export
  const analytics = await api('/api/admin/results/analytics', {
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  assert.equal(analytics.status, 200);
  const csc361Stats = analytics.body.courses.find((c) => c.courseCode === 'CSC361');
  assert.equal(csc361Stats.highestMarks, 18);
  assert.equal(csc361Stats.lowestMarks, 12);

  const resultsCsv = await api('/api/admin/results/export', {
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  assert.equal(resultsCsv.status, 200);
  assert.match(resultsCsv.headers.get('content-type') || '', /text\/csv/);
  assert.match(resultsCsv.raw, /FA24-BCS-001/);

  // 3. Admin stats, courses, window, registrations CSV, student search, notifications
  const stats = await api('/api/admin/stats', {
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  assert.equal(stats.status, 200);
  assert.equal(stats.body.totalStudents, 200);
  assert.deepEqual(stats.body.challans, { paid: 151, unpaid: 49 });
  assert.ok(stats.body.nearlyFullCourses.some((c) => c.code === 'CSC363'));

  const addCourse = await api('/api/admin/courses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({
      code: 'CSC499',
      title: 'Quantum Computing',
      creditHours: 3,
      semester: 6,
      department: 'Computing',
      totalSeats: 15,
    }),
  });
  assert.equal(addCourse.status, 201);

  const closeWin = await api('/api/admin/window', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ semester: 6, isOpen: false }),
  });
  assert.equal(closeWin.status, 200);

  const regClosed = await api('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sFresh.token}` },
    body: JSON.stringify({ courseId: addCourse.body.course.id }),
  });
  assert.equal(regClosed.status, 403);

  await api('/api/admin/window', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ semester: 6, isOpen: true }),
  });

  const regOpen = await api('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sFresh.token}` },
    body: JSON.stringify({ courseId: addCourse.body.course.id }),
  });
  assert.equal(regOpen.status, 201);

  const regsCsv = await api(`/api/admin/registrations/export?courseId=${addCourse.body.course.id}`, {
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  assert.equal(regsCsv.status, 200);
  assert.match(regsCsv.raw, /CSC499,Quantum Computing/);

  const searchStudents = await api('/api/admin/students?q=FA25-BCS-002&page=1&limit=5', {
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  assert.equal(searchStudents.status, 200);
  assert.equal(searchStudents.raw.includes('passwordHash'), false);
  assert.equal(searchStudents.body.students[0].feeDefaulter, true);

  const notifs = await api('/api/notifications', {
    headers: { Authorization: `Bearer ${sHappy.token}` },
  });
  assert.equal(notifs.status, 200);
  assert.ok(notifs.body.notifications.some((n) => n.message.includes('Results published')));

  console.log('2. Admin Analytics, Stats, Window, CSV, Student Search & Notifications PASS:', {
    totalStudents: stats.body.totalStudents,
    challans: stats.body.challans,
    nearlyFull: stats.body.nearlyFullCourses.map((c) => c.code),
    defaulterSearchRoll: searchStudents.body.students[0].rollNumber,
    notificationsCount: notifs.body.notifications.length,
  });
}

main().catch((err) => {
  console.error('Results/Admin verification failed:', err);
  process.exit(1);
});
