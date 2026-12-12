import { Router } from 'express';
import db from '../db.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { GRADING_SCALE, calculateGradeInfo } from '../services/grading.js';

const router = Router();

// Public/authenticated access to official grading scale
router.get('/scale', (_req, res) => {
  res.json({ gradingScale: GRADING_SCALE });
});

router.use(authenticate, requireRole('student'));

// Student's own published results (historical + new published exam results)
router.get('/my', (req, res) => {
  const historyRows = db
    .prepare(
      `SELECT h.id, h.semester, h.courseCode, cc.title AS courseTitle, h.creditHours,
              h.marks, h.totalMarks
       FROM resultsHistory h
       LEFT JOIN courseCatalog cc ON cc.courseCode = h.courseCode
       WHERE h.student = ? AND h.isPublished = 1
       ORDER BY h.semester ASC, h.courseCode ASC, h.id ASC`
    )
    .all(req.user.id);

  const historyResults = historyRows.map((row) => {
    const { percentage, grade, gradePoints } = calculateGradeInfo(row.marks, row.totalMarks);
    return {
      id: `hist-${row.id}`,
      source: 'history',
      examId: null,
      examTitle: 'Historical Course Result',
      examType: 'final',
      courseCode: row.courseCode,
      courseTitle: row.courseTitle || row.courseCode,
      creditHours: row.creditHours,
      semester: row.semester,
      marks: row.marks,
      totalMarks: row.totalMarks,
      percentage,
      grade,
      gradePoints,
      publishedAt: null,
    };
  });

  const examRows = db
    .prepare(
      `SELECT r.id, r.exam AS examId, e.title AS examTitle, e.type AS examType,
              c.code AS courseCode, c.title AS courseTitle, c.creditHours,
              r.semester, r.marks, e.totalMarks, r.publishedAt
       FROM results r
       JOIN exams e ON e.id = r.exam
       JOIN courses c ON c.id = e.course
       WHERE r.student = ? AND e.isResultPublished = 1 AND r.publishedAt IS NOT NULL
       ORDER BY r.semester ASC, c.code ASC, r.id ASC`
    )
    .all(req.user.id);

  const examResults = examRows.map((row) => {
    const { percentage, grade, gradePoints } = calculateGradeInfo(row.marks, row.totalMarks);
    return {
      id: row.id,
      source: 'exam',
      examId: row.examId,
      examTitle: row.examTitle,
      examType: row.examType,
      courseCode: row.courseCode,
      courseTitle: row.courseTitle,
      creditHours: row.creditHours,
      semester: row.semester,
      marks: row.marks,
      totalMarks: row.totalMarks,
      percentage,
      grade,
      gradePoints,
      publishedAt: row.publishedAt,
    };
  });

  return res.json({
    results: [...historyResults, ...examResults],
    gradingScale: GRADING_SCALE,
  });
});

// Semester GPA and cumulative CGPA weighted by credit hours, computed dynamically on read
router.get('/cgpa', (req, res) => {
  const historyRows = db
    .prepare(
      `SELECT h.semester, h.courseCode, h.creditHours, h.marks, h.totalMarks
       FROM resultsHistory h
       WHERE h.student = ? AND h.isPublished = 1
       ORDER BY h.semester ASC, h.courseCode ASC`
    )
    .all(req.user.id);

  const examRows = db
    .prepare(
      `SELECT r.semester, e.course AS courseId, c.code AS courseCode, c.creditHours,
              r.marks, e.totalMarks
       FROM results r
       JOIN exams e ON e.id = r.exam
       JOIN courses c ON c.id = e.course
       WHERE r.student = ? AND e.isResultPublished = 1 AND r.publishedAt IS NOT NULL
       ORDER BY r.semester ASC, c.code ASC`
    )
    .all(req.user.id);

  // Aggregate new exam results per (semester, courseCode)
  const examByCourseSem = new Map();
  for (const row of examRows) {
    const key = `${row.semester}:${row.courseCode}`;
    const existing = examByCourseSem.get(key) || {
      semester: row.semester,
      courseCode: row.courseCode,
      creditHours: row.creditHours,
      marks: 0,
      totalMarks: 0,
    };
    existing.marks += Number(row.marks);
    existing.totalMarks += Number(row.totalMarks);
    examByCourseSem.set(key, existing);
  }

  const allEntries = [
    ...historyRows.map((h) => ({
      semester: h.semester,
      courseCode: h.courseCode,
      creditHours: h.creditHours,
      marks: h.marks,
      totalMarks: h.totalMarks,
    })),
    ...examByCourseSem.values(),
  ];

  const bySemester = new Map();
  let totalQualityPoints = 0;
  let totalCredits = 0;

  for (const entry of allEntries) {
    const { grade, gradePoints, percentage } = calculateGradeInfo(entry.marks, entry.totalMarks);
    const qualityPoints = gradePoints * entry.creditHours;

    totalQualityPoints += qualityPoints;
    totalCredits += entry.creditHours;

    const sem = bySemester.get(entry.semester) || {
      semester: entry.semester,
      creditHours: 0,
      qualityPoints: 0,
      courses: [],
    };
    sem.creditHours += entry.creditHours;
    sem.qualityPoints += qualityPoints;
    sem.courses.push({
      courseCode: entry.courseCode,
      creditHours: entry.creditHours,
      percentage,
      grade,
      gradePoints,
    });
    bySemester.set(entry.semester, sem);
  }

  const semesters = Array.from(bySemester.values()).map((sem) => ({
    semester: sem.semester,
    creditHours: sem.creditHours,
    gpa: sem.creditHours > 0 ? Number((sem.qualityPoints / sem.creditHours).toFixed(2)) : 0,
    courses: sem.courses,
  }));

  const cgpa = totalCredits > 0 ? Number((totalQualityPoints / totalCredits).toFixed(2)) : 0;

  return res.json({
    cgpa,
    totalCredits,
    semesters,
    gradingScale: GRADING_SCALE,
  });
});

export default router;
