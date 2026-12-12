import { Router } from 'express';
import db from '../db.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  expireAttemptIfNeeded,
  findAllDateSheetClashes,
  findClashesForExam,
  getRegisteredStudentIdsForCourse,
  notifyStudents,
  parseTimeToMinutes,
} from '../services/examUtils.js';
import { calculateGradeInfo, toCsv } from '../services/grading.js';
import { promoteWaitlistedStudents } from '../services/waitlist.js';
import { invalidateCoursesCache } from './courses.js';

const router = Router();

router.use(authenticate, requireRole('admin'));

function validateExamPayload(body, existing = null) {
  const courseId =
    body.courseId !== undefined || body.course !== undefined
      ? Number.parseInt(body.courseId ?? body.course, 10)
      : existing?.course;
  const title = body.title !== undefined ? String(body.title).trim() : existing?.title;
  const type = body.type !== undefined ? String(body.type).trim() : existing?.type || 'midterm';
  const date = body.date !== undefined ? String(body.date).trim() : existing?.date;
  const startTime = body.startTime !== undefined ? String(body.startTime).trim() : existing?.startTime;
  const durationMinutes =
    body.durationMinutes !== undefined
      ? Number.parseInt(body.durationMinutes, 10)
      : existing?.durationMinutes;
  const room = body.room !== undefined ? String(body.room).trim() : existing?.room;
  const totalMarks =
    body.totalMarks !== undefined ? Number.parseInt(body.totalMarks, 10) : existing?.totalMarks;
  const opensAt = body.opensAt !== undefined ? body.opensAt : existing?.opensAt ?? null;
  const closesAt = body.closesAt !== undefined ? body.closesAt : existing?.closesAt ?? null;

  if (!Number.isInteger(courseId) || courseId <= 0) {
    return { error: 'A valid courseId is required.' };
  }
  if (!title) {
    return { error: 'Exam title is required.' };
  }
  if (!['midterm', 'final', 'quiz'].includes(type)) {
    return { error: "Exam type must be 'midterm', 'final', or 'quiz'." };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) {
    return { error: 'Date must be in YYYY-MM-DD format.' };
  }
  if (parseTimeToMinutes(startTime) === null) {
    return { error: 'startTime must be in HH:MM (24-hour) format.' };
  }
  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) {
    return { error: 'durationMinutes must be a positive integer.' };
  }
  if (!room) {
    return { error: 'Room is required.' };
  }
  if (!Number.isInteger(totalMarks) || totalMarks <= 0) {
    return { error: 'totalMarks must be a positive integer.' };
  }
  if (opensAt && closesAt && Date.parse(opensAt) >= Date.parse(closesAt)) {
    return { error: 'opensAt must be earlier than closesAt.' };
  }

  return {
    data: {
      course: courseId,
      title,
      type,
      date,
      startTime,
      durationMinutes,
      room,
      totalMarks,
      opensAt,
      closesAt,
    },
  };
}

router.get('/exams', (_req, res) => {
  const exams = db
    .prepare(
      `SELECT e.*, c.code AS courseCode, c.title AS courseTitle, c.semester,
              (SELECT COUNT(*) FROM examQuestions q WHERE q.exam = e.id) AS questionCount
       FROM exams e
       JOIN courses c ON c.id = e.course
       ORDER BY e.date ASC, e.startTime ASC`
    )
    .all();
  res.json({ exams });
});

router.post('/exams', (req, res) => {
  const parsed = validateExamPayload(req.body ?? {});
  if (parsed.error) {
    return res.status(400).json({ error: parsed.error });
  }
  const candidate = parsed.data;

  const createTx = db.transaction(() => {
    const course = db.prepare('SELECT * FROM courses WHERE id = ?').get(candidate.course);
    if (!course) {
      return { status: 404, body: { error: 'Course not found.' } };
    }

    const clashes = findClashesForExam(candidate);
    if (clashes.length > 0) {
      return {
        status: 409,
        body: {
          error: clashes[0].message,
          clashes,
        },
      };
    }

    const info = db
      .prepare(
        `INSERT INTO exams (
          course, title, type, date, startTime, durationMinutes, room, totalMarks,
          opensAt, closesAt, isDateSheetPublished, isResultPublished, isRevised
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0)`
      )
      .run(
        candidate.course,
        candidate.title,
        candidate.type,
        candidate.date,
        candidate.startTime,
        candidate.durationMinutes,
        candidate.room,
        candidate.totalMarks,
        candidate.opensAt,
        candidate.closesAt
      );

    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(info.lastInsertRowid);
    return { status: 201, body: { message: 'Exam entry created.', exam } };
  });

  const outcome = createTx.immediate();
  return res.status(outcome.status).json(outcome.body);
});

router.patch('/exams/:id', (req, res) => {
  const examId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(examId) || examId <= 0) {
    return res.status(400).json({ error: 'Invalid exam ID.' });
  }

  const editTx = db.transaction(() => {
    const existing = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
    if (!existing) {
      return { status: 404, body: { error: 'Exam not found.' } };
    }

    const parsed = validateExamPayload(req.body ?? {}, existing);
    if (parsed.error) {
      return { status: 400, body: { error: parsed.error } };
    }
    const candidate = parsed.data;

    const course = db.prepare('SELECT * FROM courses WHERE id = ?').get(candidate.course);
    if (!course) {
      return { status: 404, body: { error: 'Course not found.' } };
    }

    const clashes = findClashesForExam(candidate, examId);
    if (clashes.length > 0) {
      return {
        status: 409,
        body: {
          error: clashes[0].message,
          clashes,
        },
      };
    }

    const nextRevised = existing.isDateSheetPublished ? 1 : existing.isRevised;

    db.prepare(
      `UPDATE exams
       SET course = ?, title = ?, type = ?, date = ?, startTime = ?, durationMinutes = ?,
           room = ?, totalMarks = ?, opensAt = ?, closesAt = ?, isRevised = ?
       WHERE id = ?`
    ).run(
      candidate.course,
      candidate.title,
      candidate.type,
      candidate.date,
      candidate.startTime,
      candidate.durationMinutes,
      candidate.room,
      candidate.totalMarks,
      candidate.opensAt,
      candidate.closesAt,
      nextRevised,
      examId
    );

    if (existing.isDateSheetPublished) {
      const affectedIds = new Set([
        ...getRegisteredStudentIdsForCourse(existing.course),
        ...getRegisteredStudentIdsForCourse(candidate.course),
      ]);
      notifyStudents(
        Array.from(affectedIds),
        `Revised date sheet: ${course.code} (${candidate.title}) is now scheduled on ${candidate.date} at ${candidate.startTime} in ${candidate.room}.`
      );
    }

    const updated = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
    return {
      status: 200,
      body: {
        message: existing.isDateSheetPublished
          ? 'Exam updated, marked as revised, and affected students notified.'
          : 'Exam entry updated.',
        exam: updated,
      },
    };
  });

  const outcome = editTx.immediate();
  return res.status(outcome.status).json(outcome.body);
});

router.delete('/exams/:id', (req, res) => {
  const examId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(examId) || examId <= 0) {
    return res.status(400).json({ error: 'Invalid exam ID.' });
  }

  const deleteTx = db.transaction(() => {
    const existing = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
    if (!existing) {
      return { status: 404, body: { error: 'Exam not found.' } };
    }

    const course = db.prepare('SELECT * FROM courses WHERE id = ?').get(existing.course);

    if (existing.isDateSheetPublished) {
      const affectedIds = getRegisteredStudentIdsForCourse(existing.course);
      notifyStudents(
        affectedIds,
        `Exam removed from published date sheet: ${course?.code || ''} (${existing.title}) originally scheduled on ${existing.date} at ${existing.startTime}.`
      );
    }

    db.prepare('DELETE FROM exams WHERE id = ?').run(examId);
    return {
      status: 200,
      body: {
        message: existing.isDateSheetPublished
          ? 'Published exam deleted and affected students notified.'
          : 'Exam entry deleted.',
      },
    };
  });

  const outcome = deleteTx.immediate();
  return res.status(outcome.status).json(outcome.body);
});

router.patch('/datesheet/publish', (req, res) => {
  const semesterFilter =
    req.body?.semester !== undefined ? Number.parseInt(req.body.semester, 10) : null;

  if (req.body?.semester !== undefined && Number.isNaN(semesterFilter)) {
    return res.status(400).json({ error: 'Invalid semester filter.' });
  }

  const publishTx = db.transaction(() => {
    const exams =
      semesterFilter !== null
        ? db
            .prepare(
              `SELECT e.* FROM exams e
               JOIN courses c ON c.id = e.course
               WHERE c.semester = ? AND e.opensAt IS NULL
               ORDER BY e.date ASC, e.startTime ASC`
            )
            .all(semesterFilter)
        : db
            .prepare('SELECT * FROM exams WHERE opensAt IS NULL ORDER BY date ASC, startTime ASC')
            .all();

    if (exams.length === 0) {
      return { status: 404, body: { error: 'No exams found to publish.' } };
    }

    const clashes = findAllDateSheetClashes(exams);
    if (clashes.length > 0) {
      return {
        status: 409,
        body: {
          error: 'Cannot publish date sheet: exam clashes detected.',
          clashes,
        },
      };
    }

    const examIds = exams.map((e) => e.id);
    const placeholders = examIds.map(() => '?').join(', ');
    db.prepare(`UPDATE exams SET isDateSheetPublished = 1 WHERE id IN (${placeholders})`).run(
      ...examIds
    );

    const affectedStudents = new Set();
    for (const exam of exams) {
      for (const sid of getRegisteredStudentIdsForCourse(exam.course)) {
        affectedStudents.add(sid);
      }
    }
    notifyStudents(
      Array.from(affectedStudents),
      'The examination date sheet has been published. Check your personalized date sheet for room and timing details.'
    );

    return {
      status: 200,
      body: {
        message: 'Date sheet published successfully.',
        publishedCount: examIds.length,
      },
    };
  });

  const outcome = publishTx.immediate();
  return res.status(outcome.status).json(outcome.body);
});

// Publish exam results from graded attempts
function publishResultsHandler(req, res) {
  const examId = Number.parseInt(req.params.examId ?? req.body?.examId ?? req.body?.exam, 10);
  if (!Number.isInteger(examId) || examId <= 0) {
    return res.status(400).json({ error: 'A valid examId is required.' });
  }

  const publishTx = db.transaction(() => {
    const exam = db
      .prepare(
        `SELECT e.*, c.code AS courseCode, c.title AS courseTitle, c.semester
         FROM exams e
         JOIN courses c ON c.id = e.course
         WHERE e.id = ?`
      )
      .get(examId);

    if (!exam) {
      return { status: 404, body: { error: 'Exam not found.' } };
    }

    const attempts = db.prepare('SELECT * FROM examAttempts WHERE exam = ?').all(examId);
    const nowMs = Date.now();
    const publishedAt = new Date(nowMs).toISOString();

    const findExistingResult = db.prepare(
      'SELECT id FROM results WHERE exam = ? AND student = ? LIMIT 1'
    );
    const updateResult = db.prepare(
      'UPDATE results SET marks = ?, grade = ?, semester = ?, publishedAt = ? WHERE id = ?'
    );
    const insertResult = db.prepare(
      'INSERT INTO results (exam, student, marks, grade, semester, publishedAt) VALUES (?, ?, ?, ?, ?, ?)'
    );

    const publishedSummary = [];
    const notifiedStudentIds = [];

    for (const rawAttempt of attempts) {
      const { attempt } = expireAttemptIfNeeded(rawAttempt, exam, nowMs);
      if (
        (attempt.status !== 'submitted' && attempt.status !== 'auto_submitted') ||
        attempt.score === null ||
        attempt.score === undefined
      ) {
        continue;
      }

      const { percentage, grade } = calculateGradeInfo(attempt.score, exam.totalMarks);
      const existing = findExistingResult.get(examId, attempt.student);

      if (existing) {
        updateResult.run(attempt.score, grade, exam.semester, publishedAt, existing.id);
      } else {
        insertResult.run(examId, attempt.student, attempt.score, grade, exam.semester, publishedAt);
      }

      publishedSummary.push({
        studentId: attempt.student,
        marks: attempt.score,
        totalMarks: exam.totalMarks,
        percentage,
        grade,
      });
      notifiedStudentIds.push(attempt.student);
    }

    db.prepare('UPDATE exams SET isResultPublished = 1 WHERE id = ?').run(examId);
    notifyStudents(
      notifiedStudentIds,
      `Results published for ${exam.courseCode} (${exam.title}). Check your results and CGPA.`
    );

    return {
      status: 200,
      body: {
        message: `Published ${publishedSummary.length} result(s) for ${exam.courseCode}.`,
        examId,
        publishedCount: publishedSummary.length,
        results: publishedSummary,
      },
    };
  });

  const outcome = publishTx.immediate();
  return res.status(outcome.status).json(outcome.body);
}

router.patch('/results/publish', publishResultsHandler);
router.patch('/results/:examId/publish', publishResultsHandler);

// Per-course results analytics (average, highest, lowest)
router.get('/results/analytics', (req, res) => {
  const courseId =
    req.query.courseId !== undefined ? Number.parseInt(req.query.courseId, 10) : null;

  if (req.query.courseId !== undefined && Number.isNaN(courseId)) {
    return res.status(400).json({ error: 'Invalid courseId filter.' });
  }

  const whereClause =
    courseId !== null
      ? 'WHERE e.isResultPublished = 1 AND r.publishedAt IS NOT NULL AND c.id = ?'
      : 'WHERE e.isResultPublished = 1 AND r.publishedAt IS NOT NULL';
  const params = courseId !== null ? [courseId] : [];

  const rows = db
    .prepare(
      `SELECT c.id AS courseId, c.code AS courseCode, c.title AS courseTitle, c.creditHours,
              COUNT(r.id) AS resultCount,
              ROUND(AVG(r.marks), 2) AS averageMarks,
              MAX(r.marks) AS highestMarks,
              MIN(r.marks) AS lowestMarks,
              ROUND(AVG((r.marks * 100.0) / e.totalMarks), 2) AS averagePercentage,
              ROUND(MAX((r.marks * 100.0) / e.totalMarks), 2) AS highestPercentage,
              ROUND(MIN((r.marks * 100.0) / e.totalMarks), 2) AS lowestPercentage
       FROM results r
       JOIN exams e ON e.id = r.exam
       JOIN courses c ON c.id = e.course
       ${whereClause}
       GROUP BY c.id
       ORDER BY c.code ASC`
    )
    .all(...params);

  return res.json({ courses: rows });
});

// CSV export of published results
router.get('/results/export', (req, res) => {
  const courseId =
    req.query.courseId !== undefined ? Number.parseInt(req.query.courseId, 10) : null;
  const examId = req.query.examId !== undefined ? Number.parseInt(req.query.examId, 10) : null;

  const filters = ['e.isResultPublished = 1', 'r.publishedAt IS NOT NULL'];
  const params = [];
  if (courseId !== null && !Number.isNaN(courseId)) {
    filters.push('c.id = ?');
    params.push(courseId);
  }
  if (examId !== null && !Number.isNaN(examId)) {
    filters.push('e.id = ?');
    params.push(examId);
  }

  const rows = db
    .prepare(
      `SELECT u.rollNumber, u.name AS studentName, c.code AS courseCode, c.title AS courseTitle,
              e.title AS examTitle, r.semester, r.marks, e.totalMarks, r.publishedAt
       FROM results r
       JOIN users u ON u.id = r.student
       JOIN exams e ON e.id = r.exam
       JOIN courses c ON c.id = e.course
       WHERE ${filters.join(' AND ')}
       ORDER BY c.code ASC, u.rollNumber ASC`
    )
    .all(...params);

  const csvRows = rows.map((r) => {
    const { percentage, grade } = calculateGradeInfo(r.marks, r.totalMarks);
    return [
      r.rollNumber,
      r.studentName,
      r.courseCode,
      r.courseTitle,
      r.examTitle,
      r.semester,
      r.marks,
      r.totalMarks,
      percentage,
      grade,
      r.publishedAt,
    ];
  });

  const csv = toCsv(
    [
      'rollNumber',
      'studentName',
      'courseCode',
      'courseTitle',
      'examTitle',
      'semester',
      'marks',
      'totalMarks',
      'percentage',
      'grade',
      'publishedAt',
    ],
    csvRows
  );

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="results-export.csv"');
  return res.send(csv);
});

// Correct marks on an existing result (CGPA & student results recompute on read)
router.patch('/results/:resultId', (req, res) => {
  const resultId = Number.parseInt(req.params.resultId, 10);
  const marks = Number(req.body?.marks);

  if (!Number.isInteger(resultId) || resultId <= 0) {
    return res.status(400).json({ error: 'Invalid result ID.' });
  }
  if (!Number.isFinite(marks) || marks < 0) {
    return res.status(400).json({ error: 'marks must be a non-negative number.' });
  }

  const row = db
    .prepare(
      `SELECT r.*, e.totalMarks
       FROM results r
       JOIN exams e ON e.id = r.exam
       WHERE r.id = ?`
    )
    .get(resultId);

  if (!row) {
    return res.status(404).json({ error: 'Result record not found.' });
  }
  if (marks > row.totalMarks) {
    return res.status(400).json({ error: `marks cannot exceed totalMarks (${row.totalMarks}).` });
  }

  const { percentage, grade } = calculateGradeInfo(marks, row.totalMarks);
  db.prepare('UPDATE results SET marks = ?, grade = ? WHERE id = ?').run(marks, grade, resultId);

  return res.json({
    message: 'Result marks updated.',
    result: {
      id: resultId,
      examId: row.exam,
      studentId: row.student,
      marks,
      totalMarks: row.totalMarks,
      percentage,
      grade,
    },
  });
});

// Admin dashboard stats
router.get('/stats', (_req, res) => {
  const totalStudents = db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'student'")
    .get().count;

  const paidChallans = db
    .prepare("SELECT COUNT(*) AS count FROM challans WHERE status = 'paid'")
    .get().count;

  const unpaidChallans = db
    .prepare("SELECT COUNT(*) AS count FROM challans WHERE status != 'paid'")
    .get().count;

  const todayPrefix = new Date().toISOString().slice(0, 10);
  const registrationsToday = db
    .prepare(
      "SELECT COUNT(*) AS count FROM registrations WHERE status = 'registered' AND substr(createdAt, 1, 10) = ?"
    )
    .get(todayPrefix).count;

  const nearlyFullCourses = db
    .prepare(
      `SELECT id, code, title, totalSeats, enrolledCount, (totalSeats - enrolledCount) AS remainingSeats
       FROM courses
       WHERE totalSeats > 0 AND ((totalSeats - enrolledCount) <= 2 OR enrolledCount * 10 >= totalSeats * 8)
       ORDER BY (totalSeats - enrolledCount) ASC, code ASC`
    )
    .all();

  return res.json({
    totalStudents,
    challans: {
      paid: paidChallans,
      unpaid: unpaidChallans,
    },
    registrationsToday,
    nearlyFullCourses,
  });
});

// Admin add course
router.post('/courses', (req, res) => {
  const body = req.body ?? {};
  const code = String(body.code || '').trim().toUpperCase();
  const title = String(body.title || '').trim();
  const creditHours = Number.parseInt(body.creditHours, 10);
  const semester = Number.parseInt(body.semester, 10);
  const department = String(body.department || '').trim();
  const totalSeats = Number(body.totalSeats);

  if (!code || !title || !department) {
    return res.status(400).json({ error: 'code, title, and department are required.' });
  }
  if (!Number.isInteger(creditHours) || creditHours <= 0) {
    return res.status(400).json({ error: 'creditHours must be a positive integer.' });
  }
  if (!Number.isInteger(semester) || semester <= 0) {
    return res.status(400).json({ error: 'semester must be a positive integer.' });
  }
  if (!Number.isInteger(totalSeats) || totalSeats < 0) {
    return res.status(400).json({ error: 'totalSeats must be a non-negative integer.' });
  }

  try {
    const info = db
      .prepare(
        `INSERT INTO courses (code, title, creditHours, semester, department, totalSeats, enrolledCount)
         VALUES (?, ?, ?, ?, ?, ?, 0)`
      )
      .run(code, title, creditHours, semester, department, totalSeats);

    invalidateCoursesCache();
    const course = db
      .prepare(
        'SELECT id, code, title, creditHours, semester, department, totalSeats, enrolledCount, (totalSeats - enrolledCount) AS remainingSeats FROM courses WHERE id = ?'
      )
      .get(info.lastInsertRowid);

    return res.status(201).json({ message: 'Course created successfully.', course });
  } catch (err) {
    if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: `Course code ${code} already exists.` });
    }
    throw err;
  }
});

// Admin edit course metadata & totalSeats (promotes waitlist in order when seats increase)
router.patch('/courses/:id', (req, res) => {
  const courseId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return res.status(400).json({ error: 'Invalid course ID.' });
  }

  const editTx = db.transaction(() => {
    const existing = db.prepare('SELECT * FROM courses WHERE id = ?').get(courseId);
    if (!existing) {
      return { status: 404, body: { error: 'Course not found.' } };
    }

    const body = req.body ?? {};
    const code = body.code !== undefined ? String(body.code).trim().toUpperCase() : existing.code;
    const title = body.title !== undefined ? String(body.title).trim() : existing.title;
    const creditHours =
      body.creditHours !== undefined ? Number.parseInt(body.creditHours, 10) : existing.creditHours;
    const semester =
      body.semester !== undefined ? Number.parseInt(body.semester, 10) : existing.semester;
    const department =
      body.department !== undefined ? String(body.department).trim() : existing.department;

    const rawSeats = body.totalSeats;
    const newTotalSeats =
      rawSeats !== undefined
        ? rawSeats === '' || rawSeats === null
          ? Number.NaN
          : Number(rawSeats)
        : existing.totalSeats;

    if (!code || !title || !department) {
      return { status: 400, body: { error: 'code, title, and department cannot be empty.' } };
    }
    if (!Number.isInteger(creditHours) || creditHours <= 0) {
      return { status: 400, body: { error: 'creditHours must be a positive integer.' } };
    }
    if (!Number.isInteger(semester) || semester <= 0) {
      return { status: 400, body: { error: 'semester must be a positive integer.' } };
    }
    if (!Number.isInteger(newTotalSeats) || newTotalSeats < 0) {
      return { status: 400, body: { error: 'totalSeats must be a non-negative integer.' } };
    }
    if (newTotalSeats < existing.enrolledCount) {
      return {
        status: 400,
        body: {
          error: `Cannot set totalSeats (${newTotalSeats}) below current enrolledCount (${existing.enrolledCount}).`,
        },
      };
    }

    db.prepare(
      `UPDATE courses
       SET code = ?, title = ?, creditHours = ?, semester = ?, department = ?, totalSeats = ?
       WHERE id = ?`
    ).run(code, title, creditHours, semester, department, newTotalSeats, courseId);

    let promotedStudentIds = [];
    if (newTotalSeats > existing.totalSeats) {
      promotedStudentIds = promoteWaitlistedStudents({
        ...existing,
        code,
        title,
        creditHours,
        totalSeats: newTotalSeats,
      });
    }

    const updated = db
      .prepare(
        'SELECT id, code, title, creditHours, semester, department, totalSeats, enrolledCount, (totalSeats - enrolledCount) AS remainingSeats FROM courses WHERE id = ?'
      )
      .get(courseId);

    return {
      status: 200,
      invalidateCache: true,
      body: {
        message:
          promotedStudentIds.length > 0
            ? `Course updated and ${promotedStudentIds.length} waitlisted student(s) promoted.`
            : 'Course updated successfully.',
        course: updated,
        promotedCount: promotedStudentIds.length,
        promotedStudentIds,
      },
    };
  });

  try {
    const outcome = editTx.immediate();
    if (outcome.invalidateCache) {
      invalidateCoursesCache();
    }
    return res.status(outcome.status).json(outcome.body);
  } catch (err) {
    if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'Course code already exists.' });
    }
    throw err;
  }
});

// Open or close registration window
router.patch('/window', (req, res) => {
  const body = req.body ?? {};
  if (body.isOpen === undefined) {
    return res.status(400).json({ error: 'isOpen (boolean) is required.' });
  }

  const isOpenInt = body.isOpen === true || body.isOpen === 1 || body.isOpen === 'true' ? 1 : 0;
  const semester = body.semester !== undefined ? Number.parseInt(body.semester, 10) : 4;

  if (!Number.isInteger(semester) || semester <= 0) {
    return res.status(400).json({ error: 'Invalid semester.' });
  }

  const existing = db
    .prepare('SELECT * FROM registrationWindows WHERE semester = ? ORDER BY id DESC LIMIT 1')
    .get(semester);

  const nowIso = new Date().toISOString();
  const defaultEndIso = new Date(Date.now() + 30 * 86400000).toISOString();

  const startTime = body.startTime ? String(body.startTime).trim() : existing?.startTime || nowIso;
  let endTime = body.endTime ? String(body.endTime).trim() : existing?.endTime || defaultEndIso;
  if (isOpenInt === 1 && !body.endTime && endTime < nowIso) {
    endTime = defaultEndIso;
  }

  if (existing) {
    db.prepare(
      'UPDATE registrationWindows SET startTime = ?, endTime = ?, isOpen = ? WHERE id = ?'
    ).run(startTime, endTime, isOpenInt, existing.id);
  } else {
    db.prepare(
      'INSERT INTO registrationWindows (semester, startTime, endTime, isOpen) VALUES (?, ?, ?, ?)'
    ).run(semester, startTime, endTime, isOpenInt);
  }

  const windowRow = db
    .prepare('SELECT id, semester, startTime, endTime, isOpen FROM registrationWindows WHERE semester = ? ORDER BY id DESC LIMIT 1')
    .get(semester);

  return res.json({
    message: `Registration window for semester ${semester} is now ${isOpenInt ? 'open' : 'closed'}.`,
    window: { ...windowRow, isOpen: Boolean(windowRow.isOpen) },
  });
});

// Registrations per course
router.get('/registrations', (req, res) => {
  const courseId =
    req.query.courseId !== undefined ? Number.parseInt(req.query.courseId, 10) : null;
  const statusFilter = req.query.status ? String(req.query.status).trim() : null;

  if (req.query.courseId !== undefined && Number.isNaN(courseId)) {
    return res.status(400).json({ error: 'Invalid courseId filter.' });
  }
  if (statusFilter && !['registered', 'waitlisted', 'dropped'].includes(statusFilter)) {
    return res.status(400).json({ error: 'Invalid registration status filter.' });
  }

  const courseWhere = courseId !== null ? 'WHERE c.id = ?' : '';
  const courseParams = courseId !== null ? [courseId] : [];

  const coursesSummary = db
    .prepare(
      `SELECT c.id AS courseId, c.code AS courseCode, c.title AS courseTitle, c.semester,
              c.totalSeats, c.enrolledCount, (c.totalSeats - c.enrolledCount) AS remainingSeats,
              SUM(CASE WHEN r.status = 'registered' THEN 1 ELSE 0 END) AS registeredCount,
              SUM(CASE WHEN r.status = 'waitlisted' THEN 1 ELSE 0 END) AS waitlistedCount,
              SUM(CASE WHEN r.status = 'dropped' THEN 1 ELSE 0 END) AS droppedCount
       FROM courses c
       LEFT JOIN registrations r ON r.course = c.id
       ${courseWhere}
       GROUP BY c.id
       ORDER BY c.code ASC`
    )
    .all(...courseParams);

  const regFilters = [];
  const regParams = [];
  if (courseId !== null) {
    regFilters.push('r.course = ?');
    regParams.push(courseId);
  }
  if (statusFilter) {
    regFilters.push('r.status = ?');
    regParams.push(statusFilter);
  }
  const regWhere = regFilters.length ? `WHERE ${regFilters.join(' AND ')}` : '';

  const registrations = db
    .prepare(
      `SELECT r.id, r.course AS courseId, c.code AS courseCode, c.title AS courseTitle,
              r.student AS studentId, u.rollNumber, u.name AS studentName, r.status, r.createdAt
       FROM registrations r
       JOIN courses c ON c.id = r.course
       JOIN users u ON u.id = r.student
       ${regWhere}
       ORDER BY c.code ASC, r.createdAt ASC, r.id ASC`
    )
    .all(...regParams);

  return res.json({ courses: coursesSummary, registrations });
});

// CSV export of registrations per course
router.get('/registrations/export', (req, res) => {
  const courseId =
    req.query.courseId !== undefined ? Number.parseInt(req.query.courseId, 10) : null;
  const statusFilter = req.query.status ? String(req.query.status).trim() : null;

  const filters = [];
  const params = [];
  if (courseId !== null && !Number.isNaN(courseId)) {
    filters.push('r.course = ?');
    params.push(courseId);
  }
  if (statusFilter && ['registered', 'waitlisted', 'dropped'].includes(statusFilter)) {
    filters.push('r.status = ?');
    params.push(statusFilter);
  }
  const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

  const rows = db
    .prepare(
      `SELECT c.code AS courseCode, c.title AS courseTitle, u.rollNumber, u.name AS studentName,
              u.email, u.semester, r.status, r.createdAt
       FROM registrations r
       JOIN courses c ON c.id = r.course
       JOIN users u ON u.id = r.student
       ${whereClause}
       ORDER BY c.code ASC, r.createdAt ASC`
    )
    .all(...params);

  const csv = toCsv(
    ['courseCode', 'courseTitle', 'rollNumber', 'studentName', 'email', 'semester', 'status', 'createdAt'],
    rows.map((r) => [
      r.courseCode,
      r.courseTitle,
      r.rollNumber,
      r.studentName,
      r.email,
      r.semester,
      r.status,
      r.createdAt,
    ])
  );

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="registrations-export.csv"');
  return res.send(csv);
});

// Student search by name or roll number with pagination (never leaks passwordHash)
router.get('/students', (req, res) => {
  const q = String(req.query.q || '').trim();
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
  const offset = (page - 1) * limit;

  const filters = ["role = 'student'"];
  const params = [];

  if (q) {
    filters.push('(LOWER(name) LIKE LOWER(?) OR LOWER(rollNumber) LIKE LOWER(?))');
    params.push(`%${q}%`, `%${q}%`);
  }

  const whereClause = `WHERE ${filters.join(' AND ')}`;
  const total = db
    .prepare(`SELECT COUNT(*) AS count FROM users ${whereClause}`)
    .get(...params).count;

  const students = db
    .prepare(
      `SELECT id, name, rollNumber, email, semester, department, program, isDefaulter
       FROM users
       ${whereClause}
       ORDER BY rollNumber ASC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset)
    .map((s) => ({
      ...s,
      isDefaulter: Boolean(s.isDefaulter),
      feeDefaulter: Boolean(s.isDefaulter),
    }));

  return res.json({
    students,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export default router;
