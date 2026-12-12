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

async function login(identifier) {
  const res = await api('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password: 'password123' }),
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
  const admin = await login('admin@cit.edu.pk');
  const teacher = await login('teacher@cit.edu.pk');
  const s1 = await login('2024-CS-001'); // registered in CS-402 (4 cr) & CS-408 (3 cr)
  const s2 = await login('2024-CS-002'); // registered in CS-402 (4 cr) & CS-408 (3 cr)
  const s3 = await login('2024-CS-003'); // registered in CS-402 (4 cr) & CS-408 (3 cr)

  // 1. Create two online exams (10 MCQs each, totalMarks=20): CS-402 (4 cr) & CS-408 (3 cr)
  const opensAt = new Date(Date.now() - 60_000).toISOString();
  const closesAt = new Date(Date.now() + 3600_000).toISOString();

  const exam402 = await api('/api/exams', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${teacher.token}` },
    body: JSON.stringify({
      courseId: 2, // CS-402 (4 credit hours)
      title: 'CS-402 Graded MCQ Exam',
      type: 'final',
      durationMinutes: 30,
      opensAt,
      closesAt,
      questions: makeMcqs(10, 2),
    }),
  });
  assert.equal(exam402.status, 201);

  const exam408 = await api('/api/exams', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${teacher.token}` },
    body: JSON.stringify({
      courseId: 8, // CS-408 (3 credit hours)
      title: 'CS-408 Graded MCQ Exam',
      type: 'midterm',
      durationMinutes: 30,
      opensAt,
      closesAt,
      questions: makeMcqs(10, 2),
    }),
  });
  assert.equal(exam408.status, 201);

  // s1: 9/10 in CS-402 (90% -> A, 4.0) and 7/10 in CS-408 (70% -> B, 3.0)
  // s2: 6/10 in CS-402 (60% -> C, 2.0) and 5/10 in CS-408 (50% -> D, 1.0)
  // s3: 4/10 in CS-402 (40% -> F, 0.0)
  await submitMcqExam(s1.token, exam402.body.exam.id, 9);
  await submitMcqExam(s1.token, exam408.body.exam.id, 7);
  await submitMcqExam(s2.token, exam402.body.exam.id, 6);
  await submitMcqExam(s2.token, exam408.body.exam.id, 5);
  await submitMcqExam(s3.token, exam402.body.exam.id, 4);

  // Before publishing, GET /api/results/my must be empty
  const myBeforePublish = await api('/api/results/my', {
    headers: { Authorization: `Bearer ${s1.token}` },
  });
  assert.equal(myBeforePublish.status, 200);
  assert.equal(myBeforePublish.body.results.length, 0);

  // 2. Publish results for both exams
  const pub402 = await api('/api/admin/results/publish', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ examId: exam402.body.exam.id }),
  });
  assert.equal(pub402.status, 200);
  assert.equal(pub402.body.publishedCount, 3);

  const pub408 = await api('/api/admin/results/publish', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ examId: exam408.body.exam.id }),
  });
  assert.equal(pub408.status, 200);
  assert.equal(pub408.body.publishedCount, 2);

  // Verify grading bands & student isolation on GET /api/results/my
  const s1Results = await api('/api/results/my', {
    headers: { Authorization: `Bearer ${s1.token}` },
  });
  const s2Results = await api('/api/results/my', {
    headers: { Authorization: `Bearer ${s2.token}` },
  });
  const s3Results = await api('/api/results/my', {
    headers: { Authorization: `Bearer ${s3.token}` },
  });

  assert.equal(s1Results.body.results.length, 2);
  assert.equal(s1Results.body.results.find((r) => r.courseCode === 'CS-402').grade, 'A');
  assert.equal(s1Results.body.results.find((r) => r.courseCode === 'CS-408').grade, 'B');
  assert.equal(s2Results.body.results.find((r) => r.courseCode === 'CS-402').grade, 'C');
  assert.equal(s2Results.body.results.find((r) => r.courseCode === 'CS-408').grade, 'D');
  assert.equal(s3Results.body.results.find((r) => r.courseCode === 'CS-402').grade, 'F');

  // 3. Weighted CGPA on read: s1 has A(4.0)*4 + B(3.0)*3 = 25 / 7 = 3.57
  const cgpaBefore = await api('/api/results/cgpa', {
    headers: { Authorization: `Bearer ${s1.token}` },
  });
  assert.equal(cgpaBefore.status, 200);
  assert.equal(cgpaBefore.body.cgpa, 3.57);
  assert.equal(cgpaBefore.body.semesters[0].gpa, 3.57);

  // Correct s1's CS-408 mark from 14 (70% B) to 18 (90% A) -> CGPA updates automatically to 4.0!
  const cs408ResultId = s1Results.body.results.find((r) => r.courseCode === 'CS-408').id;
  const correctMark = await api(`/api/admin/results/${cs408ResultId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ marks: 18 }),
  });
  assert.equal(correctMark.status, 200);
  assert.equal(correctMark.body.result.grade, 'A');

  const cgpaAfter = await api('/api/results/cgpa', {
    headers: { Authorization: `Bearer ${s1.token}` },
  });
  assert.equal(cgpaAfter.body.cgpa, 4.0);
  assert.equal(cgpaAfter.body.semesters[0].gpa, 4.0);
  console.log('1. Results & Weighted CGPA PASS:', {
    gradesVerified: ['A', 'B', 'C', 'D', 'F'],
    cgpaBeforeCorrection: cgpaBefore.body.cgpa,
    cgpaAfterMarkCorrection: cgpaAfter.body.cgpa,
  });

  // 4. Admin per-course analytics & CSV export
  const analytics = await api('/api/admin/results/analytics', {
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  assert.equal(analytics.status, 200);
  const cs402Stats = analytics.body.courses.find((c) => c.courseCode === 'CS-402');
  assert.equal(cs402Stats.highestMarks, 18);
  assert.equal(cs402Stats.lowestMarks, 8);
  assert.equal(cs402Stats.averageMarks, 12.67);

  const resultsCsv = await api('/api/admin/results/export', {
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  assert.equal(resultsCsv.status, 200);
  assert.match(resultsCsv.headers.get('content-type') || '', /text\/csv/);
  assert.match(resultsCsv.raw, /^rollNumber,studentName,courseCode/);
  assert.match(resultsCsv.raw, /2024-CS-001,Ali Raza,CS-402/);
  console.log('2. Admin Results Analytics & CSV PASS:', {
    cs402Analytics: {
      avg: cs402Stats.averageMarks,
      high: cs402Stats.highestMarks,
      low: cs402Stats.lowestMarks,
    },
    csvLines: resultsCsv.raw.trim().split('\n').length,
  });

  // 5. Admin stats
  const stats = await api('/api/admin/stats', {
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  assert.equal(stats.status, 200);
  assert.equal(stats.body.totalStudents, 10);
  assert.deepEqual(stats.body.challans, { paid: 6, unpaid: 4 });
  assert.ok(stats.body.nearlyFullCourses.length >= 3);

  // 6. Admin course add & edit
  const addCourse = await api('/api/admin/courses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({
      code: 'CS-499',
      title: 'Cloud Computing',
      creditHours: 3,
      semester: 4,
      department: 'Computer Science',
      totalSeats: 20,
    }),
  });
  assert.equal(addCourse.status, 201);
  const newCourseId = addCourse.body.course.id;

  const editCourse = await api(`/api/admin/courses/${newCourseId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ title: 'Distributed Cloud Systems', totalSeats: 25 }),
  });
  assert.equal(editCourse.status, 200);
  assert.equal(editCourse.body.course.title, 'Distributed Cloud Systems');
  assert.equal(editCourse.body.course.totalSeats, 25);

  // 7. Registration window close & open
  const closeWin = await api('/api/admin/window', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ semester: 4, isOpen: false }),
  });
  assert.equal(closeWin.status, 200);
  assert.equal(closeWin.body.window.isOpen, false);

  const regWhileClosed = await api('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s3.token}` },
    body: JSON.stringify({ courseId: newCourseId }),
  });
  assert.equal(regWhileClosed.status, 403);

  const openWin = await api('/api/admin/window', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.token}` },
    body: JSON.stringify({ semester: 4, isOpen: true }),
  });
  assert.equal(openWin.status, 200);
  assert.equal(openWin.body.window.isOpen, true);

  const regAfterOpen = await api('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s3.token}` },
    body: JSON.stringify({ courseId: newCourseId }),
  });
  assert.equal(regAfterOpen.status, 201);

  // 8. Registrations per course + CSV export
  const regsPerCourse = await api(`/api/admin/registrations?courseId=${newCourseId}`, {
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  assert.equal(regsPerCourse.status, 200);
  assert.equal(regsPerCourse.body.courses[0].registeredCount, 1);

  const regsCsv = await api(`/api/admin/registrations/export?courseId=${newCourseId}`, {
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  assert.equal(regsCsv.status, 200);
  assert.match(regsCsv.headers.get('content-type') || '', /text\/csv/);
  assert.match(regsCsv.raw, /CS-499,Distributed Cloud Systems,2024-CS-003/);

  // 9. Student search by name or roll number with pagination (no passwordHash)
  const searchByName = await api('/api/admin/students?q=ali&page=1&limit=5', {
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  assert.equal(searchByName.status, 200);
  assert.equal(searchByName.raw.includes('passwordHash'), false);
  assert.ok(searchByName.body.students.some((s) => s.rollNumber === '2024-CS-001'));

  const searchByRoll = await api('/api/admin/students?q=2024-CS-010&page=1&limit=5', {
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  assert.equal(searchByRoll.status, 200);
  assert.equal(searchByRoll.body.students.length, 1);
  assert.equal(searchByRoll.body.students[0].isDefaulter, true);

  // 10. Notifications for current user
  const s1Notifs = await api('/api/notifications', {
    headers: { Authorization: `Bearer ${s1.token}` },
  });
  assert.equal(s1Notifs.status, 200);
  assert.ok(s1Notifs.body.notifications.some((n) => n.message.includes('Results published')));

  console.log('3. Admin Stats, Courses, Window, Registrations CSV, Search, Notifications PASS:', {
    stats: {
      totalStudents: stats.body.totalStudents,
      challans: stats.body.challans,
      nearlyFullCount: stats.body.nearlyFullCourses.length,
    },
    regWhileClosedStatus: regWhileClosed.status,
    regAfterOpenStatus: regAfterOpen.status,
    regsCsvRows: regsCsv.raw.trim().split('\n').length - 1,
    searchByNameMatches: searchByName.body.students.map((s) => s.rollNumber),
    searchByRollMatch: searchByRoll.body.students[0].rollNumber,
    s1NotificationCount: s1Notifs.body.notifications.length,
  });
}

main().catch((err) => {
  console.error('Results/Admin verification failed:', err);
  process.exit(1);
});
