import { Router } from 'express';
import db from '../db.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { promoteWaitlistedStudents } from '../services/waitlist.js';

const router = Router();

const CACHE_TTL_MS = 5000;
const coursesCache = new Map();

export function invalidateCoursesCache() {
  coursesCache.clear();
}

router.get('/', authenticate, (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
  const offset = (page - 1) * limit;

  // Enforce student semester filtering strictly on the server
  const targetSemester =
    req.user.role === 'student'
      ? req.user.semester
      : req.query.semester !== undefined
        ? Number.parseInt(req.query.semester, 10)
        : null;

  if (req.user.role !== 'student' && req.query.semester !== undefined && Number.isNaN(targetSemester)) {
    return res.status(400).json({ error: 'Invalid semester query parameter.' });
  }

  const cacheKey = `${req.user.role === 'student' ? `sem:${targetSemester}` : `admin:${targetSemester ?? 'all'}`}:p${page}:l${limit}`;
  const cached = coursesCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return res.json({ ...cached.payload, cached: true });
  }

  const whereClause = targetSemester !== null ? 'WHERE semester = ?' : '';
  const params = targetSemester !== null ? [targetSemester] : [];

  const total = db
    .prepare(`SELECT COUNT(*) AS count FROM courses ${whereClause}`)
    .get(...params).count;

  const rows = db
    .prepare(
      `SELECT id, code, title, creditHours, semester, department, totalSeats, enrolledCount,
              (totalSeats - enrolledCount) AS remainingSeats
       FROM courses
       ${whereClause}
       ORDER BY semester ASC, code ASC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  const payload = {
    courses: rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };

  coursesCache.set(cacheKey, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    payload,
  });

  return res.json({ ...payload, cached: false });
});

function updateCourseSeatsHandler(req, res) {
  const courseId = Number.parseInt(req.params.id, 10);
  const rawSeats = req.body?.totalSeats;
  const parsedSeats =
    rawSeats === '' || rawSeats === null || rawSeats === undefined ? Number.NaN : Number(rawSeats);

  if (!Number.isInteger(courseId) || courseId <= 0) {
    return res.status(400).json({ error: 'Invalid course ID.' });
  }

  if (!Number.isInteger(parsedSeats) || parsedSeats < 0) {
    return res.status(400).json({ error: 'totalSeats must be a non-negative integer.' });
  }
  const newTotalSeats = parsedSeats;

  const updateSeatsTx = db.transaction(() => {
    const course = db.prepare('SELECT * FROM courses WHERE id = ?').get(courseId);
    if (!course) {
      return { status: 404, body: { error: 'Course not found.' } };
    }

    if (newTotalSeats < course.enrolledCount) {
      return {
        status: 400,
        body: {
          error: `Cannot set totalSeats (${newTotalSeats}) below current enrolledCount (${course.enrolledCount}).`,
        },
      };
    }

    db.prepare('UPDATE courses SET totalSeats = ? WHERE id = ?').run(newTotalSeats, courseId);

    let promotedStudentIds = [];
    if (newTotalSeats > course.totalSeats) {
      promotedStudentIds = promoteWaitlistedStudents({ ...course, totalSeats: newTotalSeats });
    }

    const updatedCourse = db
      .prepare(
        `SELECT id, code, title, creditHours, semester, department, totalSeats, enrolledCount,
                (totalSeats - enrolledCount) AS remainingSeats
         FROM courses WHERE id = ?`
      )
      .get(courseId);

    return {
      status: 200,
      invalidateCache: true,
      body: {
        message:
          promotedStudentIds.length > 0
            ? `Updated totalSeats to ${newTotalSeats} and promoted ${promotedStudentIds.length} waitlisted student(s).`
            : `Updated totalSeats to ${newTotalSeats}.`,
        course: updatedCourse,
        promotedCount: promotedStudentIds.length,
        promotedStudentIds,
      },
    };
  });

  const outcome = updateSeatsTx.immediate();
  if (outcome.invalidateCache) {
    invalidateCoursesCache();
  }
  return res.status(outcome.status).json(outcome.body);
}

// Admin: update course totalSeats (rejects below enrolledCount, auto-promotes waitlist when increased)
router.patch('/:id', authenticate, requireRole('admin'), updateCourseSeatsHandler);
router.patch('/:id/seats', authenticate, requireRole('admin'), updateCourseSeatsHandler);

export default router;
