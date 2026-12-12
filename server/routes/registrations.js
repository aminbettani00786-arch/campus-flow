import { Router } from 'express';
import db from '../db.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { invalidateCoursesCache } from './courses.js';
import { MAX_CREDIT_HOURS, promoteWaitlistedStudents } from '../services/waitlist.js';

const router = Router();

router.get('/my', authenticate, requireRole('student'), (req, res) => {
  const registrations = db
    .prepare(
      `SELECT r.id, r.student, r.course, r.status, r.createdAt,
              c.code, c.title, c.creditHours, c.semester, c.department,
              c.totalSeats, c.enrolledCount, (c.totalSeats - c.enrolledCount) AS remainingSeats
       FROM registrations r
       JOIN courses c ON c.id = r.course
       WHERE r.student = ?
       ORDER BY r.createdAt DESC, r.id DESC`
    )
    .all(req.user.id);

  const totalCreditHours = registrations
    .filter((r) => r.status === 'registered')
    .reduce((sum, r) => sum + r.creditHours, 0);

  const slot =
    db
      .prepare('SELECT semester, slotStart, slotEnd FROM registrationSlots WHERE student = ?')
      .get(req.user.id) || null;

  return res.json({
    registrations,
    totalCreditHours,
    maxCreditHours: MAX_CREDIT_HOURS,
    slot,
  });
});

router.post('/', authenticate, requireRole('student'), (req, res) => {
  const courseId = Number.parseInt(req.body?.courseId ?? req.body?.course, 10);
  const joinWaitlist = Boolean(req.body?.joinWaitlist);

  if (!Number.isInteger(courseId) || courseId <= 0) {
    return res.status(400).json({ error: 'A valid courseId is required.' });
  }

  const registerTx = db.transaction(() => {
    const student = db
      .prepare('SELECT id, semester, isDefaulter FROM users WHERE id = ?')
      .get(req.user.id);

    if (!student) {
      return { status: 404, body: { error: 'Student account not found.' } };
    }

    // 1. Check registration window is open for student's semester
    const nowMs = Date.now();
    const windows = db
      .prepare(
        `SELECT id, semester, startTime, endTime
         FROM registrationWindows
         WHERE semester = ? AND isOpen = 1`
      )
      .all(student.semester);

    const openWindow = windows.find(
      (w) => Date.parse(w.startTime) <= nowMs && Date.parse(w.endTime) >= nowMs
    );

    if (!openWindow) {
      return {
        status: 403,
        body: { error: `Registration window is closed for semester ${student.semester}.` },
      };
    }

    // 1b. Enforce student's registration slot (cannot register before slotStart)
    const slot = db
      .prepare('SELECT slotStart, slotEnd FROM registrationSlots WHERE student = ?')
      .get(student.id);

    if (slot && nowMs < Date.parse(slot.slotStart)) {
      return {
        status: 403,
        body: {
          error: `Registration blocked: your registration slot opens at ${slot.slotStart}.`,
          slotStart: slot.slotStart,
          slotEnd: slot.slotEnd,
        },
      };
    }

    // 2. Check fee clearance (not defaulter & has paid challan)
    if (student.isDefaulter) {
      return {
        status: 403,
        body: { error: 'Registration blocked: your account is flagged as a fee defaulter.' },
      };
    }

    const paidChallan = db
      .prepare("SELECT id FROM challans WHERE student = ? AND status = 'paid' LIMIT 1")
      .get(student.id);

    if (!paidChallan) {
      return {
        status: 403,
        body: { error: 'Registration blocked: semester fee challan must be paid before registering.' },
      };
    }

    // 3. Check course exists & matches student's semester
    const course = db.prepare('SELECT * FROM courses WHERE id = ?').get(courseId);
    if (!course) {
      return { status: 404, body: { error: 'Course not found.' } };
    }
    if (course.semester !== student.semester) {
      return {
        status: 403,
        body: {
          error: `Course ${course.code} belongs to semester ${course.semester}, not your semester (${student.semester}).`,
        },
      };
    }

    // 4. Check not already registered or waitlisted (reuse dropped row if present)
    const existingReg = db
      .prepare('SELECT * FROM registrations WHERE student = ? AND course = ?')
      .get(student.id, course.id);

    if (existingReg && existingReg.status === 'registered') {
      return { status: 409, body: { error: `You are already registered for ${course.code}.` } };
    }
    if (existingReg && existingReg.status === 'waitlisted') {
      return { status: 409, body: { error: `You are already waitlisted for ${course.code}.` } };
    }

    // 5. Check credit hour limit (18)
    const currentCredits = db
      .prepare(
        `SELECT COALESCE(SUM(c.creditHours), 0) AS total
         FROM registrations r
         JOIN courses c ON c.id = r.course
         WHERE r.student = ? AND r.status = 'registered'`
      )
      .get(student.id).total;

    if (currentCredits + course.creditHours > MAX_CREDIT_HOURS) {
      return {
        status: 400,
        body: {
          error: `Credit limit exceeded: registering ${course.code} (${course.creditHours} cr) would bring your total to ${currentCredits + course.creditHours}/${MAX_CREDIT_HOURS} credit hours.`,
        },
      };
    }

    // 6. Atomic seat update
    const seatUpdate = db
      .prepare('UPDATE courses SET enrolledCount = enrolledCount + 1 WHERE id = ? AND enrolledCount < totalSeats')
      .run(course.id);

    const createdAt = new Date().toISOString();

    if (seatUpdate.changes === 0) {
      if (!joinWaitlist) {
        return {
          status: 409,
          body: {
            error: `Course ${course.code} is full (${course.totalSeats}/${course.totalSeats} seats filled). You may join the waitlist.`,
            courseFull: true,
            waitlistOffered: true,
            courseId: course.id,
          },
        };
      }

      let regId;
      if (existingReg) {
        // Reactivate previously dropped row inside the same transaction
        db.prepare("UPDATE registrations SET status = 'waitlisted', createdAt = ? WHERE id = ?").run(
          createdAt,
          existingReg.id
        );
        regId = existingReg.id;
      } else {
        const ins = db
          .prepare("INSERT INTO registrations (student, course, status, createdAt) VALUES (?, ?, 'waitlisted', ?)")
          .run(student.id, course.id, createdAt);
        regId = ins.lastInsertRowid;
      }

      const registration = db.prepare('SELECT * FROM registrations WHERE id = ?').get(regId);
      return {
        status: 201,
        body: {
          message: `Added to waitlist for ${course.code}.`,
          waitlisted: true,
          registration,
        },
      };
    }

    // Seat claimed atomically; insert or reactivate dropped row
    let regId;
    if (existingReg) {
      db.prepare("UPDATE registrations SET status = 'registered', createdAt = ? WHERE id = ?").run(
        createdAt,
        existingReg.id
      );
      regId = existingReg.id;
    } else {
      const ins = db
        .prepare("INSERT INTO registrations (student, course, status, createdAt) VALUES (?, ?, 'registered', ?)")
        .run(student.id, course.id, createdAt);
      regId = ins.lastInsertRowid;
    }

    const registration = db.prepare('SELECT * FROM registrations WHERE id = ?').get(regId);
    return {
      status: 201,
      invalidateCache: true,
      body: {
        message: `Successfully registered for ${course.code}.`,
        waitlisted: false,
        registration,
      },
    };
  });

  try {
    const outcome = registerTx.immediate();
    if (outcome.invalidateCache) {
      invalidateCoursesCache();
    }
    return res.status(outcome.status).json(outcome.body);
  } catch (err) {
    if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'You are already registered for this course.' });
    }
    throw err;
  }
});

router.delete('/:id', authenticate, requireRole('student'), (req, res) => {
  const regId = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(regId) || regId <= 0) {
    return res.status(400).json({ error: 'Invalid registration ID.' });
  }

  const dropTx = db.transaction(() => {
    const reg = db.prepare('SELECT * FROM registrations WHERE id = ?').get(regId);
    if (!reg) {
      return { status: 404, body: { error: 'Registration record not found.' } };
    }
    if (reg.student !== req.user.id) {
      return { status: 403, body: { error: 'Forbidden: you can only drop your own registrations.' } };
    }
    if (reg.status === 'dropped') {
      return { status: 400, body: { error: 'This course registration is already dropped.' } };
    }

    const course = db.prepare('SELECT * FROM courses WHERE id = ?').get(reg.course);

    if (reg.status === 'waitlisted') {
      db.prepare("UPDATE registrations SET status = 'dropped' WHERE id = ?").run(reg.id);
      return {
        status: 200,
        body: {
          message: `Removed from waitlist for ${course.code}.`,
          promotedStudentId: null,
        },
      };
    }

    // Dropping an active 'registered' seat
    db.prepare("UPDATE registrations SET status = 'dropped' WHERE id = ?").run(reg.id);
    db.prepare('UPDATE courses SET enrolledCount = MAX(0, enrolledCount - 1) WHERE id = ?').run(
      reg.course
    );

    const promotedStudentIds = promoteWaitlistedStudents(course);

    return {
      status: 200,
      invalidateCache: true,
      body: {
        message: `Dropped ${course.code} successfully.`,
        promotedStudentId: promotedStudentIds[0] ?? null,
      },
    };
  });

  const outcome = dropTx.immediate();
  if (outcome.invalidateCache) {
    invalidateCoursesCache();
  }
  return res.status(outcome.status).json(outcome.body);
});

export default router;
