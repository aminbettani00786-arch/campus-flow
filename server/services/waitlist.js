import db from '../db.js';

export const MAX_CREDIT_HOURS = 18;

/**
 * Promotes as many eligible waitlisted students as available seats allow
 * in FIFO order. Must be called inside an active SQLite transaction.
 */
export function promoteWaitlistedStudents(course) {
  const waitlistedCandidates = db
    .prepare(
      `SELECT r.id, r.student
       FROM registrations r
       WHERE r.course = ? AND r.status = 'waitlisted'
       ORDER BY r.createdAt ASC, r.id ASC`
    )
    .all(course.id);

  const promotedStudentIds = [];

  for (const candidate of waitlistedCandidates) {
    const candidateCredits = db
      .prepare(
        `SELECT COALESCE(SUM(c.creditHours), 0) AS total
         FROM registrations r
         JOIN courses c ON c.id = r.course
         WHERE r.student = ? AND r.status = 'registered'`
      )
      .get(candidate.student).total;

    if (candidateCredits + course.creditHours > MAX_CREDIT_HOURS) {
      continue;
    }

    const claimed = db
      .prepare(
        'UPDATE courses SET enrolledCount = enrolledCount + 1 WHERE id = ? AND enrolledCount < totalSeats'
      )
      .run(course.id);

    if (claimed.changes === 0) {
      break;
    }

    db.prepare("UPDATE registrations SET status = 'registered' WHERE id = ?").run(candidate.id);
    db.prepare(
      'INSERT INTO notifications (user, message, createdAt, isRead) VALUES (?, ?, ?, 0)'
    ).run(
      candidate.student,
      `A seat opened in ${course.code} (${course.title}) and you have been automatically promoted from the waitlist.`,
      new Date().toISOString()
    );

    promotedStudentIds.push(candidate.student);
  }

  return promotedStudentIds;
}
