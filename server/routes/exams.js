import { Router } from 'express';
import db from '../db.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  expireAttemptIfNeeded,
  getAttemptDeadlineMs,
  gradeExamAttempt,
} from '../services/examUtils.js';

const router = Router();

function getPublicQuestionsForExam(examId) {
  const rows = db
    .prepare(
      'SELECT id, exam, text, optionsJSON, marks FROM examQuestions WHERE exam = ? ORDER BY id ASC'
    )
    .all(examId);

  return rows.map((q) => ({
    id: q.id,
    exam: q.exam,
    text: q.text,
    options: JSON.parse(q.optionsJSON),
    marks: q.marks,
  }));
}

function validateAndMergeAnswers(examId, existingAnswers, incomingAnswers) {
  if (!incomingAnswers || typeof incomingAnswers !== 'object' || Array.isArray(incomingAnswers)) {
    return { error: 'answers must be an object mapping questionId to option index.' };
  }

  const questions = db
    .prepare('SELECT id, optionsJSON FROM examQuestions WHERE exam = ?')
    .all(examId);
  const questionMap = new Map(questions.map((q) => [String(q.id), JSON.parse(q.optionsJSON)]));

  const merged = { ...existingAnswers };

  for (const [qId, choice] of Object.entries(incomingAnswers)) {
    const options = questionMap.get(String(qId));
    if (!options) {
      return { error: `Question ${qId} does not belong to this exam.` };
    }
    if (choice === null) {
      delete merged[String(qId)];
      continue;
    }
    if (!Number.isInteger(choice) || choice < 0 || choice >= options.length) {
      return { error: `Invalid option index for question ${qId}.` };
    }
    merged[String(qId)] = choice;
  }

  return { merged };
}

// Public/overview list of published exams (never returns correctIndex)
router.get('/', (_req, res) => {
  const exams = db
    .prepare(
      `SELECT e.id, e.course, c.code AS courseCode, c.title AS courseTitle,
              e.title, e.type, e.date, e.startTime, e.durationMinutes,
              e.room, e.totalMarks, e.opensAt, e.closesAt,
              e.isDateSheetPublished, e.isResultPublished, e.isRevised,
              (SELECT COUNT(*) FROM examQuestions q WHERE q.exam = e.id) AS questionCount
       FROM exams e
       JOIN courses c ON c.id = e.course
       WHERE e.isDateSheetPublished = 1
       ORDER BY e.date ASC, e.startTime ASC`
    )
    .all();

  res.json(exams);
});

// List online MCQ exams (opensAt/closesAt windows, never returns correctIndex)
router.get('/online', authenticate, (req, res) => {
  const exams = db
    .prepare(
      `SELECT e.id, e.course, c.code AS courseCode, c.title AS courseTitle, c.semester,
              e.title, e.type, e.durationMinutes, e.totalMarks, e.opensAt, e.closesAt,
              (SELECT COUNT(*) FROM examQuestions q WHERE q.exam = e.id) AS questionCount
       FROM exams e
       JOIN courses c ON c.id = e.course
       WHERE e.opensAt IS NOT NULL AND e.closesAt IS NOT NULL
       ORDER BY e.opensAt ASC`
    )
    .all();

  return res.json({ exams });
});

// Student personalized date sheet (registered courses only, sorted by date, hidden until published)
router.get('/datesheet/my', authenticate, requireRole('student'), (req, res) => {
  const student = db
    .prepare('SELECT id, isDefaulter FROM users WHERE id = ?')
    .get(req.user.id);

  if (!student) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  const paidChallan = db
    .prepare("SELECT id FROM challans WHERE student = ? AND status = 'paid' LIMIT 1")
    .get(student.id);

  if (student.isDefaulter || !paidChallan) {
    return res.json({
      blocked: true,
      message: 'Exam entry blocked: fee unpaid',
      exams: [],
    });
  }

  const exams = db
    .prepare(
      `SELECT e.id, e.course, c.code AS courseCode, c.title AS courseTitle,
              e.title, e.type, e.date, e.startTime, e.durationMinutes,
              e.room, e.totalMarks, e.opensAt, e.closesAt,
              e.isDateSheetPublished, e.isResultPublished, e.isRevised,
              (SELECT COUNT(*) FROM examQuestions q WHERE q.exam = e.id) AS questionCount
       FROM exams e
       JOIN courses c ON c.id = e.course
       JOIN registrations r ON r.course = e.course
       WHERE r.student = ? AND r.status = 'registered' AND e.isDateSheetPublished = 1
       ORDER BY e.date ASC, e.startTime ASC`
    )
    .all(student.id);

  return res.json({
    blocked: false,
    message: null,
    exams,
  });
});

// Admin or teacher creates an online MCQ exam (at least 10 questions, marks per question, duration, opensAt/closesAt)
function createOnlineExamHandler(req, res) {
  const body = req.body ?? {};
  const courseId = Number.parseInt(body.courseId ?? body.course, 10);
  const title = String(body.title || '').trim();
  const type = String(body.type || 'midterm').trim();
  const durationMinutes = Number.parseInt(body.durationMinutes, 10);
  const opensAt = body.opensAt ? String(body.opensAt).trim() : '';
  const closesAt = body.closesAt ? String(body.closesAt).trim() : '';
  const questions = body.questions;
  const isDateSheetPublished = body.isDateSheetPublished ? 1 : 0;

  if (!Number.isInteger(courseId) || courseId <= 0) {
    return res.status(400).json({ error: 'A valid courseId is required.' });
  }
  if (!title) {
    return res.status(400).json({ error: 'Exam title is required.' });
  }
  if (!['midterm', 'final', 'quiz'].includes(type)) {
    return res.status(400).json({ error: "Exam type must be 'midterm', 'final', or 'quiz'." });
  }
  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) {
    return res.status(400).json({ error: 'durationMinutes must be a positive integer.' });
  }

  const opensMs = Date.parse(opensAt);
  const closesMs = Date.parse(closesAt);
  if (!opensAt || !closesAt || Number.isNaN(opensMs) || Number.isNaN(closesMs)) {
    return res.status(400).json({ error: 'Valid ISO opensAt and closesAt timestamps are required.' });
  }
  if (opensMs >= closesMs) {
    return res.status(400).json({ error: 'opensAt must be earlier than closesAt.' });
  }

  if (!Array.isArray(questions) || questions.length < 10) {
    return res.status(400).json({ error: 'An online exam must contain at least 10 MCQ questions.' });
  }

  let computedTotalMarks = 0;
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    if (!q || typeof q.text !== 'string' || !q.text.trim()) {
      return res.status(400).json({ error: `Question ${i + 1} is missing text.` });
    }
    if (!Array.isArray(q.options) || q.options.length < 2) {
      return res.status(400).json({ error: `Question ${i + 1} must have at least 2 options.` });
    }
    if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex >= q.options.length) {
      return res.status(400).json({ error: `Question ${i + 1} has an invalid correctIndex.` });
    }
    const qMarks = q.marks === undefined ? 1 : Number(q.marks);
    if (!Number.isInteger(qMarks) || qMarks <= 0) {
      return res.status(400).json({ error: `Question ${i + 1} marks must be a positive integer.` });
    }
    computedTotalMarks += qMarks;
  }

  if (body.totalMarks !== undefined && Number(body.totalMarks) !== computedTotalMarks) {
    return res.status(400).json({
      error: `totalMarks (${body.totalMarks}) does not match sum of question marks (${computedTotalMarks}).`,
    });
  }

  const date = String(body.date || new Date(opensMs).toISOString().slice(0, 10)).trim();
  const startTime = String(body.startTime || new Date(opensMs).toISOString().slice(11, 16)).trim();
  const room = String(body.room || 'Online-Portal').trim();

  const createTx = db.transaction(() => {
    const course = db.prepare('SELECT id FROM courses WHERE id = ?').get(courseId);
    if (!course) {
      return { status: 404, body: { error: 'Course not found.' } };
    }

    const examRes = db
      .prepare(
        `INSERT INTO exams (
          course, title, type, date, startTime, durationMinutes, room, totalMarks,
          opensAt, closesAt, isDateSheetPublished, isResultPublished, isRevised
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`
      )
      .run(
        courseId,
        title,
        type,
        date,
        startTime,
        durationMinutes,
        room,
        computedTotalMarks,
        new Date(opensMs).toISOString(),
        new Date(closesMs).toISOString(),
        isDateSheetPublished
      );

    const examId = Number(examRes.lastInsertRowid);
    const insertQ = db.prepare(
      'INSERT INTO examQuestions (exam, text, optionsJSON, correctIndex, marks) VALUES (?, ?, ?, ?, ?)'
    );

    for (const q of questions) {
      const qMarks = q.marks === undefined ? 1 : Number(q.marks);
      insertQ.run(
        examId,
        q.text.trim(),
        JSON.stringify(q.options.map((o) => String(o))),
        q.correctIndex,
        qMarks
      );
    }

    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
    return {
      status: 201,
      body: {
        message: 'Online exam created successfully.',
        exam,
        questionCount: questions.length,
      },
    };
  });

  const outcome = createTx.immediate();
  return res.status(outcome.status).json(outcome.body);
}

router.post('/', authenticate, requireRole('admin', 'teacher'), createOnlineExamHandler);
router.post('/online', authenticate, requireRole('admin', 'teacher'), createOnlineExamHandler);

// Student starts or resumes an online exam attempt (once only, registered, paid, within window)
router.post('/:id/start', authenticate, requireRole('student'), (req, res) => {
  const examId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(examId) || examId <= 0) {
    return res.status(400).json({ error: 'Invalid exam ID.' });
  }

  const startTx = db.transaction(() => {
    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
    if (!exam) {
      return { status: 404, body: { error: 'Exam not found.' } };
    }

    const student = db
      .prepare('SELECT id, isDefaulter FROM users WHERE id = ?')
      .get(req.user.id);
    if (!student) {
      return { status: 404, body: { error: 'Student not found.' } };
    }

    const existingAttempt = db
      .prepare('SELECT * FROM examAttempts WHERE exam = ? AND student = ?')
      .get(examId, student.id);

    const nowMs = Date.now();

    if (existingAttempt) {
      const { attempt } = expireAttemptIfNeeded(existingAttempt, exam, nowMs);

      if (attempt.status !== 'in_progress') {
        return {
          status: 409,
          body: {
            error: 'You have already completed this exam. Only one attempt is allowed.',
            status: attempt.status,
            score: attempt.score,
            submittedAt: attempt.submittedAt,
          },
        };
      }

      const deadlineMs = getAttemptDeadlineMs(attempt, exam);
      const remainingSeconds = Math.max(0, Math.floor((deadlineMs - nowMs) / 1000));
      const questions = getPublicQuestionsForExam(examId);
      let savedAnswers = {};
      try {
        savedAnswers = JSON.parse(attempt.answersJSON || '{}');
      } catch {
        savedAnswers = {};
      }

      return {
        status: 200,
        body: {
          resumed: true,
          attemptId: attempt.id,
          examId,
          startedAt: attempt.startedAt,
          deadline: new Date(deadlineMs).toISOString(),
          remainingSeconds,
          answers: savedAnswers,
          questions,
        },
      };
    }

    // Check paid challan & non-defaulter
    const paidChallan = db
      .prepare("SELECT id FROM challans WHERE student = ? AND status = 'paid' LIMIT 1")
      .get(student.id);

    if (student.isDefaulter || !paidChallan) {
      return { status: 403, body: { error: 'Exam entry blocked: fee unpaid' } };
    }

    // Check student is actively registered in the course
    const registration = db
      .prepare("SELECT id FROM registrations WHERE student = ? AND course = ? AND status = 'registered'")
      .get(student.id, exam.course);

    if (!registration) {
      return {
        status: 403,
        body: { error: 'You are not registered for the course associated with this exam.' },
      };
    }

    // Check exam open/close window
    const opensMs = exam.opensAt ? Date.parse(exam.opensAt) : Number.NaN;
    const closesMs = exam.closesAt ? Date.parse(exam.closesAt) : Number.NaN;
    if (Number.isNaN(opensMs) || Number.isNaN(closesMs)) {
      return { status: 400, body: { error: 'This exam does not have an online window configured.' } };
    }
    if (nowMs < opensMs) {
      return { status: 403, body: { error: 'Exam window has not opened yet.' } };
    }
    if (nowMs > closesMs) {
      return { status: 403, body: { error: 'Exam window has closed.' } };
    }

    const questions = getPublicQuestionsForExam(examId);
    if (questions.length === 0) {
      return { status: 400, body: { error: 'This exam has no MCQ questions configured.' } };
    }

    const startedAt = new Date(nowMs).toISOString();
    const ins = db
      .prepare(
        "INSERT INTO examAttempts (exam, student, answersJSON, startedAt, status) VALUES (?, ?, '{}', ?, 'in_progress')"
      )
      .run(examId, student.id, startedAt);

    const newAttempt = db
      .prepare('SELECT * FROM examAttempts WHERE id = ?')
      .get(ins.lastInsertRowid);

    const deadlineMs = getAttemptDeadlineMs(newAttempt, exam);
    const remainingSeconds = Math.max(0, Math.floor((deadlineMs - nowMs) / 1000));

    return {
      status: 201,
      body: {
        resumed: false,
        attemptId: newAttempt.id,
        examId,
        startedAt,
        deadline: new Date(deadlineMs).toISOString(),
        remainingSeconds,
        answers: {},
        questions,
      },
    };
  });

  const outcome = startTx.immediate();
  return res.status(outcome.status).json(outcome.body);
});

// Student saves answers while attempt is in progress
router.patch('/:id/answers', authenticate, requireRole('student'), (req, res) => {
  const examId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(examId) || examId <= 0) {
    return res.status(400).json({ error: 'Invalid exam ID.' });
  }

  const saveTx = db.transaction(() => {
    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
    if (!exam) {
      return { status: 404, body: { error: 'Exam not found.' } };
    }

    const existingAttempt = db
      .prepare('SELECT * FROM examAttempts WHERE exam = ? AND student = ?')
      .get(examId, req.user.id);

    if (!existingAttempt) {
      return { status: 404, body: { error: 'No exam attempt found. Start the exam first.' } };
    }

    const nowMs = Date.now();
    const { attempt, justAutoSubmitted } = expireAttemptIfNeeded(existingAttempt, exam, nowMs);

    if (attempt.status !== 'in_progress') {
      return {
        status: 409,
        body: {
          error: justAutoSubmitted
            ? 'Exam deadline has passed. Your saved answers were auto-submitted and graded.'
            : 'Exam attempt has already been submitted.',
          status: attempt.status,
          score: attempt.score,
          submittedAt: attempt.submittedAt,
        },
      };
    }

    let currentAnswers = {};
    try {
      currentAnswers = JSON.parse(attempt.answersJSON || '{}');
    } catch {
      currentAnswers = {};
    }

    const validation = validateAndMergeAnswers(examId, currentAnswers, req.body?.answers);
    if (validation.error) {
      return { status: 400, body: { error: validation.error } };
    }

    db.prepare('UPDATE examAttempts SET answersJSON = ? WHERE id = ?').run(
      JSON.stringify(validation.merged),
      attempt.id
    );

    const deadlineMs = getAttemptDeadlineMs(attempt, exam);
    const remainingSeconds = Math.max(0, Math.floor((deadlineMs - nowMs) / 1000));

    return {
      status: 200,
      body: {
        message: 'Answers saved.',
        answers: validation.merged,
        remainingSeconds,
      },
    };
  });

  const outcome = saveTx.immediate();
  return res.status(outcome.status).json(outcome.body);
});

// Student submits attempt (rejects after deadline while auto-submitting & grading expired attempts)
router.post('/:id/submit', authenticate, requireRole('student'), (req, res) => {
  const examId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(examId) || examId <= 0) {
    return res.status(400).json({ error: 'Invalid exam ID.' });
  }

  const submitTx = db.transaction(() => {
    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
    if (!exam) {
      return { status: 404, body: { error: 'Exam not found.' } };
    }

    const existingAttempt = db
      .prepare('SELECT * FROM examAttempts WHERE exam = ? AND student = ?')
      .get(examId, req.user.id);

    if (!existingAttempt) {
      return { status: 404, body: { error: 'No exam attempt found. Start the exam first.' } };
    }

    const nowMs = Date.now();
    const { attempt, justAutoSubmitted } = expireAttemptIfNeeded(existingAttempt, exam, nowMs);

    if (justAutoSubmitted) {
      return {
        status: 400,
        body: {
          error: 'Submission rejected: deadline has passed. Saved answers were auto-submitted and graded.',
          status: attempt.status,
          score: attempt.score,
          totalMarks: exam.totalMarks,
          submittedAt: attempt.submittedAt,
        },
      };
    }

    if (attempt.status !== 'in_progress') {
      return {
        status: 409,
        body: {
          error: 'Exam attempt has already been submitted.',
          status: attempt.status,
          score: attempt.score,
          totalMarks: exam.totalMarks,
          submittedAt: attempt.submittedAt,
        },
      };
    }

    let finalAnswers = {};
    try {
      finalAnswers = JSON.parse(attempt.answersJSON || '{}');
    } catch {
      finalAnswers = {};
    }

    if (req.body?.answers !== undefined) {
      const validation = validateAndMergeAnswers(examId, finalAnswers, req.body.answers);
      if (validation.error) {
        return { status: 400, body: { error: validation.error } };
      }
      finalAnswers = validation.merged;
    }

    const score = gradeExamAttempt(examId, finalAnswers);
    const submittedAt = new Date(nowMs).toISOString();

    db.prepare(
      "UPDATE examAttempts SET answersJSON = ?, status = 'submitted', submittedAt = ?, score = ? WHERE id = ?"
    ).run(JSON.stringify(finalAnswers), submittedAt, score, attempt.id);

    return {
      status: 200,
      body: {
        message: 'Exam submitted and graded.',
        status: 'submitted',
        score,
        totalMarks: exam.totalMarks,
        submittedAt,
      },
    };
  });

  const outcome = submitTx.immediate();
  return res.status(outcome.status).json(outcome.body);
});

// Touch/inspect own attempt (auto-submits if expired, never exposes correct answers)
router.get('/:id/my-attempt', authenticate, requireRole('student'), (req, res) => {
  const examId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(examId) || examId <= 0) {
    return res.status(400).json({ error: 'Invalid exam ID.' });
  }

  const readTx = db.transaction(() => {
    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
    if (!exam) {
      return { status: 404, body: { error: 'Exam not found.' } };
    }

    const existingAttempt = db
      .prepare('SELECT * FROM examAttempts WHERE exam = ? AND student = ?')
      .get(examId, req.user.id);

    if (!existingAttempt) {
      return { status: 404, body: { error: 'No attempt found for this exam.' } };
    }

    const nowMs = Date.now();
    const { attempt, justAutoSubmitted } = expireAttemptIfNeeded(existingAttempt, exam, nowMs);
    const deadlineMs = getAttemptDeadlineMs(attempt, exam);
    const remainingSeconds =
      attempt.status === 'in_progress'
        ? Math.max(0, Math.floor((deadlineMs - nowMs) / 1000))
        : 0;

    return {
      status: 200,
      body: {
        attemptId: attempt.id,
        examId,
        status: attempt.status,
        justAutoSubmitted,
        startedAt: attempt.startedAt,
        submittedAt: attempt.submittedAt,
        score: attempt.score,
        totalMarks: exam.totalMarks,
        remainingSeconds,
        answers: JSON.parse(attempt.answersJSON || '{}'),
      },
    };
  });

  const outcome = readTx.immediate();
  return res.status(outcome.status).json(outcome.body);
});

export default router;
