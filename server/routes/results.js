import { Router } from 'express';
import db from '../db.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { calculateGradeInfo } from '../services/grading.js';

const router = Router();

router.use(authenticate, requireRole('student'));

// Student's own published results only
router.get('/my', (req, res) => {
  const rows = db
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

  const results = rows.map((row) => {
    const { percentage, grade, gradePoints } = calculateGradeInfo(row.marks, row.totalMarks);
    return {
      id: row.id,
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

  return res.json({ results });
});

// Semester GPA and cumulative CGPA weighted by credit hours, computed dynamically on read
router.get('/cgpa', (req, res) => {
  const rows = db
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

  // Aggregate per (semester, courseId) so multiple exams in one course combine cleanly
  const byCourseSem = new Map();
  for (const row of rows) {
    const key = `${row.semester}:${row.courseId}`;
    const existing = byCourseSem.get(key) || {
      semester: row.semester,
      courseCode: row.courseCode,
      creditHours: row.creditHours,
      marks: 0,
      totalMarks: 0,
    };
    existing.marks += Number(row.marks);
    existing.totalMarks += Number(row.totalMarks);
    byCourseSem.set(key, existing);
  }

  const bySemester = new Map();
  let totalQualityPoints = 0;
  let totalCredits = 0;

  for (const entry of byCourseSem.values()) {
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
  });
});

export default router;
