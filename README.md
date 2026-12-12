# CampusFlow: Smart Registration and Fee Portal

Submission for CITE 2026, "University Chaos" (Web Development Competition).
CampusFlow makes registration fair, fast and fraud-resistant: seats are
allocated with atomic database updates, fee challans are verifiable, and the
server enforces every rule.

## Tech stack
- Frontend: React, Vite, Tailwind CSS, react-router-dom
- Backend: Node.js (ES modules), Express
- Database: SQLite (better-sqlite3, WAL mode, indexes)
- Security: bcrypt password hashing, JWT, role middleware, rate limiting

## Setup (Node.js 20 or newer recommended)
Terminal 1 (backend):
```bash
cp .env.example backend/.env
cd backend
npm install
npm run seed
npm start
```
The API runs on http://127.0.0.1:5000

Terminal 2 (frontend):
```bash
cd frontend
npm install
npm run dev
```
Open http://127.0.0.1:5173 (use 127.0.0.1, not localhost).

Run `npm run seed` again before testing the online exam: exam windows are
calculated from the moment the seed runs. The seed is repeatable (it clears
and refills the database) and loads the official organizer dataset from
`backend/seed-data`.

## Dummy accounts
| Roll number | Password | Role | What it tests |
|---|---|---|---|
| FA24-BCS-001 | Student@123 | Student | Happy path, fee paid |
| FA24-BCS-003 | Student@123 | Student | Fee unpaid: registration and exam blocked |
| FA24-BAI-002 | Student@123 | Student | 17 credit hours: adding CSC363 hits the 18-credit limit |
| FA24-BSE-001 | Student@123 | Student | Already in CSC363: duplicate registration |
| FA25-BCS-001 | Student@123 | Student | Semester 4: registration window closed |
| FA25-BCS-002 | Student@123 | Student | Fee defaulter |
| FA23-BCS-001 | Student@123 | Student | Semester 8, CGPA 3.68 |
| ADMIN-001 | Admin@123 | Admin | Admin pages |
| TCH-001 | Teacher@123 | Teacher | Teacher account |

## Features
- Authentication: login with roll number or email, JWT, role-protected API and pages, logout clears the session.
- Fees: challan view, simulated payment, unique challan number, random verification code, public Verify Challan page, admin filter and reject.
- Registration: window, fee, slot, duplicate, credit-limit and seat checks; waitlist with automatic promotion; drop course.
- Exams: date sheet with clash detection, personalised view, publish and Revised badges; online MCQ exams with a server-side timer and auto-submit.
- Results: published results, semester GPA and CGPA weighted by credit hours.
- Admin: stats, courses and seats, registration window, challans, registrations per course, student search, publish results, CSV export.

## Load test
Start the backend (`npm start`), then in another terminal:
```bash
cd backend
npm run loadtest
```
The script reseeds the data and fires 50 simultaneous registration requests
from different paid students. Expected output:
- CSC366 (5 seats, 1 already taken): exactly 4 succeed
- A fresh 5-seat course: exactly 5 succeed
- CSC363 (3 seats, 2 taken): exactly 1 succeeds

## Load-handling techniques used
1. Staggered registration slots: each student has a slot and early registration is blocked.
2. Database indexes on roll number, challan number and course code.
3. Pagination and filtering on large lists (courses, students, challans).
4. A 5-second in-memory cache of the course list.
5. Rate limiting on login and on the Verify Challan endpoint.
6. Lightweight API responses and loading, empty and error states in the UI.

## Verification scripts
Test scripts live in `backend/` (files starting with `verify-` and the seed
checks). They cover exams, results, CGPA against the official expected values
and the official challan verification cases.

## Grading scale
Official 9-grade scale from `backend/seed-data/grading_scale.json`, shown on
the Results page. Semester GPA and CGPA = sum(grade points x credit hours) /
sum(credit hours) over all published results, computed on every read so a
corrected mark updates automatically.

GRADING TABLE HERE

## Design decisions
- Overbooking: one atomic statement, `UPDATE courses SET enrolledCount = enrolledCount + 1 WHERE id = ? AND enrolledCount < totalSeats`, inside a transaction. If no row changes, the course is full. Read-then-write would let two requests see the same free seat.
- Double payment: `UPDATE challans SET status = 'paid' WHERE id = ? AND status = 'generated'`. A second click changes zero rows and is rejected.
- Waitlist: when a student drops, the first waitlisted student gets the seat in the same transaction and receives a notification.
- Exam timer: `startedAt` is stored on the server. The deadline is the earlier of start plus duration and the window close. Late submissions are rejected, expired attempts are auto-submitted and graded, and correct answers are never sent to the browser.
- Fake challans: unique challan number plus a random verification code made with crypto.randomBytes; the public verify page leaks no other data.
- Authorization: the user id always comes from the JWT, never from the URL, so students only read their own data.

## Known limitations and future improvements
- SQLite suits a single-machine demo. Production would use PostgreSQL with row locks.
- The course cache is in memory; Redis would be shared across servers.
- Registration could use a job queue and WebSockets for live seat counts.
- Notifications are in-app only; email notifications are a next step.
- Not built: QR code on the challan and PDF challan download.

## AI usage
AI tools (Antigravity) were used to write code. We designed the rules,
tested the edge cases and can explain every part of the solution.