import { useEffect, useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';

function StatusBadge({ ok, label }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${
        ok
          ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
          : 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30'
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${ok ? 'bg-emerald-400' : 'bg-rose-400'}`} />
      {label}
    </span>
  );
}

function OverviewPage({ health, overview, user }) {
  const counts = health?.counts || {};
  const windows = overview?.registrationWindows || [];

  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <h1 className="text-2xl font-semibold text-white">Academic &amp; Examination Portal</h1>
        <p className="mt-2 text-sm text-slate-300">
          React + Vite + Tailwind on port 5173 proxying <code className="text-cyan-300">/api</code> to
          Express + SQLite (WAL &amp; foreign keys) on <code className="text-cyan-300">127.0.0.1:5000</code>.
        </p>
        {user && (
          <p className="mt-2 text-xs text-emerald-300">
            Signed in as {user.name} ({user.role}
            {user.rollNumber ? ` · ${user.rollNumber}` : ''})
          </p>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { label: 'Users', value: counts.users ?? '-' },
            { label: 'Courses', value: counts.courses ?? '-' },
            { label: 'Scheduled & Live Exams', value: counts.exams ?? '-' },
            { label: 'MCQ Questions', value: counts.examQuestions ?? '-' },
            { label: 'Challans', value: counts.challans ?? '-' },
            {
              label: 'SQLite Pragmas',
              value: health?.sqlite
                ? `${health.sqlite.journalMode?.toUpperCase()} / FK ${health.sqlite.foreignKeys ? 'ON' : 'OFF'}`
                : '-',
            },
          ].map((stat) => (
            <div key={stat.label} className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
              <div className="text-xs uppercase tracking-wider text-slate-400">{stat.label}</div>
              <div className="mt-1 text-xl font-semibold text-white">{stat.value}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <h2 className="text-lg font-medium text-white">Registration Windows</h2>
        <div className="mt-4 space-y-3">
          {windows.map((w) => (
            <div
              key={w.id}
              className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-sm"
            >
              <div>
                <div className="font-medium text-slate-100">Semester {w.semester}</div>
                <div className="text-xs text-slate-400">
                  {w.startTime.slice(0, 10)} to {w.endTime.slice(0, 10)}
                </div>
              </div>
              <StatusBadge ok={Boolean(w.isOpen)} label={w.isOpen ? 'Open' : 'Closed'} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CoursesPage({ token, user }) {
  const [courses, setCourses] = useState([]);
  const [myRegs, setMyRegs] = useState([]);
  const [totalCredits, setTotalCredits] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  async function loadCourses() {
    if (!token) return;
    setError('');
    try {
      const requests = [
        fetch('/api/courses?limit=50', { headers: { Authorization: `Bearer ${token}` } }),
      ];
      if (user?.role === 'student') {
        requests.push(
          fetch('/api/registrations/my', { headers: { Authorization: `Bearer ${token}` } })
        );
      }
      const [coursesRes, regsRes] = await Promise.all(requests);
      const coursesData = await coursesRes.json();
      if (!coursesRes.ok) {
        setError(coursesData.error || 'Failed to load courses');
        return;
      }
      setCourses(coursesData.courses || []);

      if (regsRes) {
        const regsData = await regsRes.json();
        if (regsRes.ok) {
          setMyRegs(regsData.registrations || []);
          setTotalCredits(regsData.totalCreditHours || 0);
        }
      }
    } catch {
      setError('Failed to reach /api/courses');
    }
  }

  useEffect(() => {
    loadCourses();
  }, [token]);

  async function handleRegister(courseId, joinWaitlist = false) {
    setFeedback('');
    setError('');
    const res = await fetch('/api/registrations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ courseId, joinWaitlist }),
    });
    const data = await res.json();
    if (!res.ok) {
      if (data.waitlistOffered && window.confirm(`${data.error}\n\nJoin waitlist now?`)) {
        return handleRegister(courseId, true);
      }
      setError(data.error || 'Registration failed');
      return;
    }
    setFeedback(data.message);
    await loadCourses();
  }

  async function handleDrop(regId) {
    setFeedback('');
    setError('');
    const res = await fetch(`/api/registrations/${regId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Drop failed');
      return;
    }
    setFeedback(data.message);
    await loadCourses();
  }

  if (!token) {
    return (
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <h2 className="text-xl font-semibold text-white">Courses &amp; Registration</h2>
        <p className="mt-2 text-sm text-slate-300">
          Course catalog and registration endpoints are protected on the server. Sign in on the Sign In tab first.
        </p>
      </section>
    );
  }

  const regByCourse = new Map(myRegs.map((r) => [r.course, r]));

  return (
    <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold text-white">Courses ({courses.length})</h2>
        {user?.role === 'student' && (
          <span className="text-sm text-cyan-300">Registered Credits: {totalCredits} / 18</span>
        )}
      </div>
      {feedback && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
            <tr>
              <th className="py-3 pr-4">Code</th>
              <th className="py-3 pr-4">Title</th>
              <th className="py-3 pr-4">Credits</th>
              <th className="py-3 pr-4">Seats</th>
              {user?.role === 'student' && <th className="py-3 pr-4">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {courses.map((course) => {
              const reg = regByCourse.get(course.id);
              const lowSeats = course.totalSeats <= 5;
              return (
                <tr key={course.id}>
                  <td className="py-3 pr-4 font-mono text-cyan-300">{course.code}</td>
                  <td className="py-3 pr-4 font-medium text-white">{course.title}</td>
                  <td className="py-3 pr-4 text-slate-300">{course.creditHours}</td>
                  <td className="py-3 pr-4">
                    <span className={lowSeats ? 'font-medium text-amber-300' : 'text-slate-200'}>
                      {course.enrolledCount}/{course.totalSeats} ({course.remainingSeats} left)
                    </span>
                  </td>
                  {user?.role === 'student' && (
                    <td className="py-3 pr-4">
                      {reg && reg.status !== 'dropped' ? (
                        <button
                          type="button"
                          onClick={() => handleDrop(reg.id)}
                          className="rounded bg-rose-500/20 px-2.5 py-1 text-xs font-medium text-rose-300 hover:bg-rose-500/30"
                        >
                          Drop ({reg.status})
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRegister(course.id)}
                          className="rounded bg-cyan-500/20 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-500/30"
                        >
                          {course.remainingSeats > 0 ? 'Register' : 'Join Waitlist'}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ExamsPage({ exams }) {
  const slotCounts = exams.reduce((acc, ex) => {
    const key = `${ex.date}|${ex.startTime}|${ex.room}`;
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
      <h2 className="text-xl font-semibold text-white">Examinations ({exams.length})</h2>
      <div className="mt-4 space-y-3">
        {exams.map((exam) => {
          const hasClash = slotCounts[`${exam.date}|${exam.startTime}|${exam.room}`] > 1;
          return (
            <div
              key={exam.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-800 bg-slate-950/60 p-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-cyan-300">{exam.courseCode}</span>
                  <h3 className="font-medium text-white">{exam.title}</h3>
                  {hasClash && (
                    <span className="rounded bg-rose-500/20 px-2 py-0.5 text-xs font-medium text-rose-300">
                      Room/Time Clash
                    </span>
                  )}
                  {exam.questionCount > 0 && (
                    <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-xs font-medium text-emerald-300">
                      {exam.questionCount} MCQs Ready
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {exam.type.toUpperCase()} • {exam.date} at {exam.startTime} ({exam.durationMinutes} min) •{' '}
                  {exam.room} • {exam.totalMarks} marks
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function LoginPage({ token, user, onAuthSuccess, onLogout }) {
  const [identifier, setIdentifier] = useState('2024-CS-001');
  const [password, setPassword] = useState('password123');
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login failed');
        return;
      }
      onAuthSuccess(data.token, data.user);
    } catch {
      setError('Network error reaching /api/auth/login');
    }
  }

  return (
    <section className="mx-auto max-w-md rounded-xl border border-slate-800 bg-slate-900/70 p-6">
      <h2 className="text-xl font-semibold text-white">Authentication</h2>
      <p className="mt-1 text-xs text-slate-400">
        Sign in with any seeded roll number or email (password: password123).
      </p>
      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div>
          <label htmlFor="identifier" className="block text-xs font-medium text-slate-300">
            Email or Roll Number
          </label>
          <input
            id="identifier"
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
            required
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-xs font-medium text-slate-300">
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
            required
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="flex-1 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
          >
            Sign In
          </button>
          {token && (
            <button
              type="button"
              onClick={onLogout}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800"
            >
              Sign Out
            </button>
          )}
        </div>
      </form>

      {error && (
        <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}
      {user && (
        <pre className="mt-4 overflow-x-auto rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          {JSON.stringify(user, null, 2)}
        </pre>
      )}
    </section>
  );
}

export default function App() {
  const [health, setHealth] = useState(null);
  const [overview, setOverview] = useState(null);
  const [apiError, setApiError] = useState('');
  const [token, setToken] = useState(() => localStorage.getItem('cit_token') || '');
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('cit_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [healthRes, overviewRes] = await Promise.all([
          fetch('/api/health'),
          fetch('/api/overview'),
        ]);
        if (!healthRes.ok || !overviewRes.ok) {
          throw new Error('API responded with non-OK status');
        }
        const [healthData, overviewData] = await Promise.all([
          healthRes.json(),
          overviewRes.json(),
        ]);
        if (active) {
          setHealth(healthData);
          setOverview(overviewData);
        }
      } catch (err) {
        if (active) {
          setApiError(err.message);
        }
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  function handleAuthSuccess(nextToken, nextUser) {
    localStorage.setItem('cit_token', nextToken);
    localStorage.setItem('cit_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }

  function handleLogout() {
    localStorage.removeItem('cit_token');
    localStorage.removeItem('cit_user');
    setToken('');
    setUser(null);
  }

  const navLinkClass = ({ isActive }) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      isActive ? 'bg-slate-800 text-white' : 'text-slate-300 hover:bg-slate-900 hover:text-white'
    }`;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-6">
            <span className="text-base font-bold tracking-tight text-white">CIT Portal</span>
            <nav aria-label="Main navigation" className="flex items-center gap-1">
              <NavLink to="/" end className={navLinkClass}>
                Overview
              </NavLink>
              <NavLink to="/courses" className={navLinkClass}>
                Courses
              </NavLink>
              <NavLink to="/exams" className={navLinkClass}>
                Exams
              </NavLink>
              <NavLink to="/login" className={navLinkClass}>
                Sign In
              </NavLink>
            </nav>
          </div>
          <StatusBadge
            ok={Boolean(health?.ok && !apiError)}
            label={health?.ok ? 'API Connected' : apiError || 'Connecting...'}
          />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <Routes>
          <Route path="/" element={<OverviewPage health={health} overview={overview} user={user} />} />
          <Route path="/courses" element={<CoursesPage token={token} user={user} />} />
          <Route path="/exams" element={<ExamsPage exams={overview?.exams || []} />} />
          <Route
            path="/login"
            element={
              <LoginPage
                token={token}
                user={user}
                onAuthSuccess={handleAuthSuccess}
                onLogout={handleLogout}
              />
            }
          />
        </Routes>
      </main>
    </div>
  );
}
