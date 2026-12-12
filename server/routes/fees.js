import crypto from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import db from '../db.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

const verifyLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many challan verification requests from this IP. Please wait a minute and try again.',
  },
});

export function generateChallanNumber() {
  return `CH-${new Date().getFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

export function generateVerificationCode() {
  return `VER-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

// Student: get own challan(s)
router.get('/my-challan', authenticate, requireRole('student'), (req, res) => {
  const challans = db
    .prepare(
      `SELECT id, challanNumber, student, amount, dueDate, status, paidAt, verificationCode
       FROM challans
       WHERE student = ?
       ORDER BY id DESC`
    )
    .all(req.user.id);

  if (challans.length === 0) {
    return res.status(404).json({ error: 'No fee challan found for your account.' });
  }

  return res.json({
    ...challans[0],
    challans,
  });
});

// Student: pay own challan atomically (only if status = 'generated')
router.post('/pay/:challanId', authenticate, requireRole('student'), (req, res) => {
  const challanId = Number.parseInt(req.params.challanId, 10);
  if (!Number.isInteger(challanId) || challanId <= 0) {
    return res.status(400).json({ error: 'Invalid challan ID.' });
  }

  const paidAt = new Date().toISOString();
  const verificationCode = generateVerificationCode();

  const result = db
    .prepare(
      `UPDATE challans
       SET status = 'paid', paidAt = ?, verificationCode = ?
       WHERE id = ? AND student = ? AND status = 'generated'`
    )
    .run(paidAt, verificationCode, challanId, req.user.id);

  if (result.changes === 0) {
    const existing = db
      .prepare('SELECT id, student, status FROM challans WHERE id = ?')
      .get(challanId);

    if (!existing) {
      return res.status(404).json({ error: 'Challan not found.' });
    }
    if (existing.student !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden: you can only pay your own challan.' });
    }
    if (existing.status === 'paid') {
      return res.status(409).json({ error: 'This challan has already been paid.' });
    }
    if (existing.status === 'rejected') {
      return res.status(400).json({ error: 'Rejected challans cannot be paid.' });
    }
    return res.status(400).json({ error: 'Challan cannot be paid in its current state.' });
  }

  // Clear defaulter flag if student has no remaining unpaid/rejected challans
  const unpaidCount = db
    .prepare("SELECT COUNT(*) AS count FROM challans WHERE student = ? AND status != 'paid'")
    .get(req.user.id).count;
  if (unpaidCount === 0) {
    db.prepare('UPDATE users SET isDefaulter = 0 WHERE id = ?').run(req.user.id);
  }

  const updated = db
    .prepare(
      'SELECT id, challanNumber, student, amount, dueDate, status, paidAt, verificationCode FROM challans WHERE id = ?'
    )
    .get(challanId);

  return res.json({
    message: 'Challan paid successfully.',
    challan: updated,
  });
});

// Public verification endpoint with rate limiting: returns genuine/paid/unpaid/invalid without leaking other data
router.get('/verify/:challanNumber', verifyLimiter, (req, res) => {
  const challanNumber = String(req.params.challanNumber || '').trim();
  const code = String(req.query.code || '').trim();

  if (!challanNumber) {
    return res.json({ genuine: false, status: 'invalid' });
  }

  const challan = db
    .prepare('SELECT status, verificationCode FROM challans WHERE challanNumber = ?')
    .get(challanNumber);

  if (!challan) {
    return res.json({ genuine: false, status: 'not_found' });
  }

  if (challan.status === 'paid') {
    if (code && challan.verificationCode && code === challan.verificationCode) {
      return res.json({ genuine: true, status: 'paid' });
    }
    return res.json({ genuine: false, status: 'invalid' });
  }

  if (challan.status === 'generated') {
    if (!code || (challan.verificationCode && code === challan.verificationCode)) {
      return res.json({ genuine: true, status: 'unpaid' });
    }
    return res.json({ genuine: false, status: 'invalid' });
  }

  if (challan.status === 'rejected') {
    return res.json({ genuine: false, status: 'rejected' });
  }

  return res.json({ genuine: false, status: 'invalid' });
});

function listAdminChallans(req, res) {
  const allowedStatuses = new Set(['generated', 'paid', 'rejected']);
  const status = req.query.status ? String(req.query.status).trim() : null;

  if (status && !allowedStatuses.has(status)) {
    return res.status(400).json({
      error: "Invalid status filter. Allowed values: 'generated', 'paid', 'rejected'.",
    });
  }

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
  const offset = (page - 1) * limit;

  const whereClause = status ? 'WHERE c.status = ?' : '';
  const params = status ? [status] : [];

  const total = db
    .prepare(`SELECT COUNT(*) AS count FROM challans c ${whereClause}`)
    .get(...params).count;

  // Never expose verificationCode of other users' challans
  const challans = db
    .prepare(
      `SELECT c.id, c.challanNumber, c.student, c.amount, c.dueDate, c.status, c.paidAt,
              u.name AS studentName, u.rollNumber, u.email AS studentEmail, u.department, u.semester
       FROM challans c
       JOIN users u ON u.id = c.student
       ${whereClause}
       ORDER BY c.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  return res.json({
    challans,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}

// Admin: list challans with status filter & pagination
router.get('/', authenticate, requireRole('admin'), listAdminChallans);
router.get('/challans', authenticate, requireRole('admin'), listAdminChallans);

// Admin: generate a new challan for a student using crypto.randomBytes
router.post('/generate', authenticate, requireRole('admin'), (req, res) => {
  const studentId = Number.parseInt(req.body?.studentId ?? req.body?.student, 10);
  const amount = Number(req.body?.amount);
  const dueDate = String(req.body?.dueDate || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)).trim();

  if (!Number.isInteger(studentId) || studentId <= 0) {
    return res.status(400).json({ error: 'A valid studentId is required.' });
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ error: 'A valid positive amount is required.' });
  }

  const student = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'student'").get(studentId);
  if (!student) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  const challanNumber = generateChallanNumber();
  const info = db
    .prepare(
      `INSERT INTO challans (challanNumber, student, amount, dueDate, status, paidAt, verificationCode)
       VALUES (?, ?, ?, ?, 'generated', NULL, NULL)`
    )
    .run(challanNumber, studentId, amount, dueDate);

  const created = db
    .prepare('SELECT id, challanNumber, student, amount, dueDate, status, paidAt FROM challans WHERE id = ?')
    .get(info.lastInsertRowid);

  return res.status(201).json({
    message: 'Challan generated successfully.',
    challan: created,
  });
});

function rejectChallanHandler(req, res) {
  const challanId = Number.parseInt(req.params.challanId, 10);
  if (!Number.isInteger(challanId) || challanId <= 0) {
    return res.status(400).json({ error: 'Invalid challan ID.' });
  }

  if (req.body?.status && req.body.status !== 'rejected') {
    return res.status(400).json({ error: "Admin PATCH only supports marking status as 'rejected'." });
  }

  const rejectTx = db.transaction(() => {
    const existing = db.prepare('SELECT id, challanNumber, student, status FROM challans WHERE id = ?').get(challanId);
    if (!existing) {
      return { status: 404, body: { error: 'Challan not found.' } };
    }
    if (existing.status === 'rejected') {
      return { status: 409, body: { error: 'Challan is already marked as rejected.' } };
    }

    db.prepare(
      "UPDATE challans SET status = 'rejected', paidAt = NULL, verificationCode = NULL WHERE id = ?"
    ).run(challanId);

    db.prepare(
      'INSERT INTO notifications (user, message, createdAt, isRead) VALUES (?, ?, ?, 0)'
    ).run(
      existing.student,
      `Your fee challan ${existing.challanNumber} has been marked as rejected by administration.`,
      new Date().toISOString()
    );

    const updated = db
      .prepare('SELECT id, challanNumber, student, amount, dueDate, status, paidAt FROM challans WHERE id = ?')
      .get(challanId);
    return { status: 200, body: { message: 'Challan marked as rejected.', challan: updated } };
  });

  const outcome = rejectTx();
  return res.status(outcome.status).json(outcome.body);
}

// Admin: PATCH to mark challan rejected
router.patch('/:challanId', authenticate, requireRole('admin'), rejectChallanHandler);
router.patch('/:challanId/reject', authenticate, requireRole('admin'), rejectChallanHandler);

export default router;
