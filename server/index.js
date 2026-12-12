import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import db from './db.js';
import authRoutes from './routes/auth.js';
import feesRoutes from './routes/fees.js';
import coursesRoutes from './routes/courses.js';
import registrationsRoutes from './routes/registrations.js';
import notificationsRoutes from './routes/notifications.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

for (const envPath of [path.resolve(__dirname, '../.env'), path.resolve(__dirname, '.env')]) {
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
  }
}

const PORT = Number(process.env.PORT) || 5000;
const HOST = '127.0.0.1';

const app = express();

app.use(
  cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json());

app.get('/api/health', (_req, res) => {
  const journalMode = db.pragma('journal_mode', { simple: true });
  const foreignKeys = db.pragma('foreign_keys', { simple: true });
  const counts = {
    users: db.prepare('SELECT COUNT(*) AS count FROM users').get().count,
    courses: db.prepare('SELECT COUNT(*) AS count FROM courses').get().count,
    exams: db.prepare('SELECT COUNT(*) AS count FROM exams').get().count,
    examQuestions: db.prepare('SELECT COUNT(*) AS count FROM examQuestions').get().count,
    challans: db.prepare('SELECT COUNT(*) AS count FROM challans').get().count,
    registrationWindows: db.prepare('SELECT COUNT(*) AS count FROM registrationWindows').get().count,
  };

  res.json({
    ok: true,
    service: 'cit-hackathon-server',
    host: HOST,
    port: PORT,
    sqlite: {
      journalMode,
      foreignKeys: Boolean(foreignKeys),
    },
    counts,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/fees', feesRoutes);
app.use('/api/courses', coursesRoutes);
app.use('/api/registrations', registrationsRoutes);
app.use('/api/notifications', notificationsRoutes);

app.get('/api/exams', (_req, res) => {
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
       ORDER BY e.date, e.startTime`
    )
    .all();
  res.json(exams);
});

app.get('/api/overview', (_req, res) => {
  const windows = db.prepare('SELECT * FROM registrationWindows ORDER BY id DESC').all();
  const exams = db
    .prepare(
      `SELECT e.id, c.code AS courseCode, e.title, e.type, e.date, e.startTime, e.durationMinutes,
              e.room, e.totalMarks, e.opensAt, e.closesAt, e.isDateSheetPublished,
              (SELECT COUNT(*) FROM examQuestions q WHERE q.exam = e.id) AS questionCount
       FROM exams e
       JOIN courses c ON c.id = e.course
       WHERE e.isDateSheetPublished = 1
       ORDER BY e.date, e.startTime`
    )
    .all();

  res.json({
    registrationWindows: windows,
    exams,
  });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
