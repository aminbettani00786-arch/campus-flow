import { Router } from 'express';
import db from '../db.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, (req, res) => {
  const notifications = db
    .prepare(
      'SELECT id, message, createdAt, isRead FROM notifications WHERE user = ? ORDER BY createdAt DESC, id DESC'
    )
    .all(req.user.id)
    .map((n) => ({ ...n, isRead: Boolean(n.isRead) }));

  res.json({ notifications });
});

router.patch('/:id/read', authenticate, (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid notification ID.' });
  }

  const result = db
    .prepare('UPDATE notifications SET isRead = 1 WHERE id = ? AND user = ?')
    .run(id, req.user.id);

  if (result.changes === 0) {
    return res.status(404).json({ error: 'Notification not found.' });
  }

  return res.json({ message: 'Notification marked as read.' });
});

export default router;
