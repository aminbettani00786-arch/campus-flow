import db from '../db.js';

export function parseTimeToMinutes(timeStr) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(timeStr || '').trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function examsOverlapInTime(examA, examB) {
  if (examA.date !== examB.date) return false;
  const aStart = parseTimeToMinutes(examA.startTime);
  const bStart = parseTimeToMinutes(examB.startTime);
  if (aStart === null || bStart === null) return false;
  const aEnd = aStart + Number(examA.durationMinutes);
  const bEnd = bStart + Number(examB.durationMinutes);
  return aStart < bEnd && bStart < aEnd;
}

function isVirtualRoom(room) {
  const normalized = String(room || '').trim().toLowerCase();
  return normalized === 'online-portal' || normalized === 'online';
}

export function findPairwiseClash(examA, examB) {
  if (!examsOverlapInTime(examA, examB)) return null;

  const samePhysicalRoom =
    !isVirtualRoom(examA.room) &&
    !isVirtualRoom(examB.room) &&
    String(examA.room).trim().toLowerCase() === String(examB.room).trim().toLowerCase();

  if (samePhysicalRoom) {
    return {
      type: 'room',
      message: `Room clash in ${examA.room} on ${examA.date} between "${examA.title}" (${examA.startTime}) and "${examB.title}" (${examB.startTime}).`,
      examAId: examA.id ?? null,
      examBId: examB.id ?? null,
    };
  }

  // Check if any student is actively registered in both courses (for physical exams)
  if (!isVirtualRoom(examA.room) && !isVirtualRoom(examB.room)) {
    const sharedStudents = db
      .prepare(
        `SELECT r1.student, u.rollNumber, u.name
         FROM registrations r1
         JOIN registrations r2 ON r1.student = r2.student
         JOIN users u ON u.id = r1.student
         WHERE r1.course = ? AND r2.course = ?
           AND r1.status = 'registered' AND r2.status = 'registered'`
      )
      .all(examA.course, examB.course);

    if (sharedStudents.length > 0) {
      return {
        type: 'student',
        message: `Student timetable clash on ${examA.date}: ${sharedStudents.length} registered student(s) (e.g. ${sharedStudents[0].rollNumber}) have overlapping exams "${examA.title}" and "${examB.title}".`,
        affectedStudents: sharedStudents.map((s) => s.student),
        examAId: examA.id ?? null,
        examBId: examB.id ?? null,
      };
    }
  }

  return null;
}

export function findClashesForExam(candidate, excludeExamId = null) {
  const others = excludeExamId
    ? db.prepare('SELECT * FROM exams WHERE id != ?').all(excludeExamId)
    : db.prepare('SELECT * FROM exams').all();

  const clashes = [];
  for (const other of others) {
    const clash = findPairwiseClash(candidate, other);
    if (clash) clashes.push(clash);
  }
  return clashes;
}

export function findAllDateSheetClashes(exams) {
  const clashes = [];
  for (let i = 0; i < exams.length; i++) {
    for (let j = i + 1; j < exams.length; j++) {
      const clash = findPairwiseClash(exams[i], exams[j]);
      if (clash) clashes.push(clash);
    }
  }
  return clashes;
}

export function getRegisteredStudentIdsForCourse(courseId) {
  return db
    .prepare("SELECT student FROM registrations WHERE course = ? AND status = 'registered'")
    .all(courseId)
    .map((r) => r.student);
}

export function notifyStudents(studentIds, message) {
  if (!studentIds.length) return;
  const nowIso = new Date().toISOString();
  const stmt = db.prepare(
    'INSERT INTO notifications (user, message, createdAt, isRead) VALUES (?, ?, ?, 0)'
  );
  for (const studentId of studentIds) {
    stmt.run(studentId, message, nowIso);
  }
}

export function getAttemptDeadlineMs(attempt, exam) {
  const startedMs = Date.parse(attempt.startedAt);
  const durationDeadlineMs = startedMs + Number(exam.durationMinutes) * 60 * 1000;
  const closesMs = exam.closesAt ? Date.parse(exam.closesAt) : Number.POSITIVE_INFINITY;
  return Math.min(durationDeadlineMs, closesMs);
}

export function gradeExamAttempt(examId, answersObj) {
  const questions = db
    .prepare('SELECT id, correctIndex, marks FROM examQuestions WHERE exam = ?')
    .all(examId);

  let score = 0;
  for (const q of questions) {
    const chosen = answersObj[String(q.id)] ?? answersObj[q.id];
    if (Number.isInteger(chosen) && chosen === q.correctIndex) {
      score += q.marks;
    }
  }
  return score;
}

/**
 * If an in_progress attempt has passed its deadline, auto-submit and grade it immediately.
 * Returns the latest attempt row and whether it was just auto-submitted.
 */
export function expireAttemptIfNeeded(attempt, exam, nowMs = Date.now()) {
  if (!attempt || attempt.status !== 'in_progress') {
    return { attempt, justAutoSubmitted: false };
  }

  const deadlineMs = getAttemptDeadlineMs(attempt, exam);
  if (nowMs <= deadlineMs) {
    return { attempt, justAutoSubmitted: false };
  }

  let parsedAnswers = {};
  try {
    parsedAnswers = JSON.parse(attempt.answersJSON || '{}');
  } catch {
    parsedAnswers = {};
  }

  const score = gradeExamAttempt(exam.id, parsedAnswers);
  const submittedAt = new Date(deadlineMs).toISOString();

  db.prepare(
    "UPDATE examAttempts SET status = 'auto_submitted', submittedAt = ?, score = ? WHERE id = ? AND status = 'in_progress'"
  ).run(submittedAt, score, attempt.id);

  const updated = db.prepare('SELECT * FROM examAttempts WHERE id = ?').get(attempt.id);
  return { attempt: updated, justAutoSubmitted: true };
}
