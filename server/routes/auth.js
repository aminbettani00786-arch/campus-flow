import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import db from '../db.js';
import { authenticate, getJwtSecret } from '../middleware/auth.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again later.' },
});

router.post('/login', loginLimiter, (req, res) => {
  const { identifier, email, rollNumber, password } = req.body ?? {};
  const loginKey = String(identifier || email || rollNumber || '').trim();

  if (!loginKey || !password) {
    return res.status(400).json({
      error: 'Roll number or email and password are required.',
    });
  }

  const user = db
    .prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR LOWER(rollNumber) = LOWER(?)')
    .get(loginKey, loginKey);

  if (!user || !bcrypt.compareSync(String(password), user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid roll number/email or password.' });
  }

  const payload = {
    id: user.id,
    name: user.name,
    rollNumber: user.rollNumber,
    email: user.email,
    role: user.role,
    semester: user.semester,
    department: user.department,
    program: user.program,
    isDefaulter: Boolean(user.isDefaulter),
    feeDefaulter: Boolean(user.isDefaulter),
  };

  const token = jwt.sign(payload, getJwtSecret(), { expiresIn: '12h' });
  return res.json({ token, user: payload });
});

router.get('/me', authenticate, (req, res) => {
  const user = db
    .prepare(
      'SELECT id, name, rollNumber, email, role, semester, department, program, isDefaulter FROM users WHERE id = ?'
    )
    .get(req.user.id);

  if (!user) {
    return res.status(404).json({ error: 'User account not found.' });
  }

  const slot =
    user.role === 'student'
      ? db
          .prepare('SELECT semester, slotStart, slotEnd FROM registrationSlots WHERE student = ?')
          .get(user.id) || null
      : null;

  return res.json({
    ...user,
    isDefaulter: Boolean(user.isDefaulter),
    feeDefaulter: Boolean(user.isDefaulter),
    registrationSlot: slot,
  });
});

export default router;
