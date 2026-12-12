import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/api.js';
import { downloadAuthenticatedCsv } from '../../api/downloadCsv.js';
import { useToast } from '../../context/ToastContext.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorAlert from '../../components/ErrorAlert.jsx';
import { TableSkeleton } from '../../components/Skeleton.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AdminReportsPage() {
  const { toast } = useToast();
  const [windows, setWindows] = useState([]);
  const [courseSummaries, setCourseSummaries] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [registrations, setRegistrations] = useState([]);

  const [query, setQuery] = useState('');
  const [studentPage, setStudentPage] = useState(1);
  const [students, setStudents] = useState([]);
  const [studentPagination, setStudentPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  const [loading, setLoading] = useState(true);
  const [togglingSem, setTogglingSem] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [confirmCloseWindow, setConfirmCloseWindow] = useState(null);
  const [error, setError] = useState('');

  const loadReports = useCallback(async () => {
    setError('');
    try {
      const regUrl = selectedCourseId
        ? `/api/admin/registrations?courseId=${selectedCourseId}`
        : '/api/admin/registrations';
      const [ovRes, regRes] = await Promise.all([
        api.get('/api/overview', { skipAuth: true }),
        api.get(regUrl),
      ]);
      setWindows(ovRes.registrationWindows || []);
      setCourseSummaries(regRes.courses || []);
      setRegistrations(regRes.registrations || []);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedCourseId]);

  const loadStudents = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ page: String(studentPage), limit: '10' });
      if (query.trim()) qs.set('q', query.trim());
      const data = await api.get(`/api/admin/students?${qs.toString()}`);
      setStudents(data.students || []);
      setStudentPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error(err.message);
    }
  }, [studentPage, query]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  async function applyWindowToggle(semester, nextIsOpen) {
    setTogglingSem(semester);
    try {
      const data = await api.patch('/api/admin/window', { semester, isOpen: nextIsOpen });
      toast.success(data.message);
      await loadReports();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTogglingSem(null);
    }
  }

  function handleWindowButton(w) {
    if (w.isOpen) {
      setConfirmCloseWindow(w);
    } else {
      applyWindowToggle(w.semester, true);
    }
  }

  async function handleExportRegistrations() {
    setExporting(true);
    try {
      const url = selectedCourseId
        ? `/api/admin/registrations/export?courseId=${selectedCourseId}`
        : '/api/admin/registrations/export';
      await downloadAuthenticatedCsv(url, 'registrations-export.csv');
      toast.success('Registrations CSV exported.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExporting(false);
    }
  }

  if (loading) return <TableSkeleton rows={6} />;

  return (
    <section className="space-y-6">
      <ErrorAlert message={error} onRetry={loadReports} />

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        <h1 className="text-2xl font-semibold text-white">Registration Window &amp; Reports</h1>
        <p className="mt-1 text-sm text-slate-400">
          Open or close semester registration windows, inspect course enrollments, export CSVs, and search students.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {windows.map((w) => (
            <div
              key={w.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-sm"
            >
              <div>
                <div className="mb-1 font-medium text-white">Semester {w.semester}</div>
                <StatusBadge ok={Boolean(w.isOpen)} label={w.isOpen ? 'Open' : 'Closed'} />
              </div>
              <button
                type="button"
                disabled={togglingSem === w.semester}
                onClick={() => handleWindowButton(w)}
                className={`min-h-10 rounded-lg px-3.5 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
                  w.isOpen
                    ? 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
                    : 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                }`}
              >
                {togglingSem === w.semester ? 'Updating...' : w.isOpen ? 'Close' : 'Open'}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-medium text-white">Registrations per Course</h2>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <select
              id="reports-course-filter"
              name="courseId"
              aria-label="Filter registrations by course"
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="min-h-10 min-w-0 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white sm:w-auto sm:max-w-xs"
            >
              <option value="">All Courses</option>
              {courseSummaries.map((c) => (
                <option key={c.courseId} value={c.courseId}>
                  {c.courseCode} — {c.courseTitle}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={exporting}
              onClick={handleExportRegistrations}
              className="min-h-10 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {exporting ? 'Exporting...' : 'Export CSV'}
            </button>
          </div>
        </div>

        {courseSummaries.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="No registration records found" description="Try selecting another course filter." />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[580px] text-left text-sm">
              <caption className="sr-only">Per-course registration summary</caption>
              <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <tr>
                  <th scope="col" className="py-2 pr-4">Course</th>
                  <th scope="col" className="py-2 pr-4">Title</th>
                  <th scope="col" className="py-2 pr-4">Seats</th>
                  <th scope="col" className="py-2 pr-4">Registered</th>
                  <th scope="col" className="py-2 pr-4">Waitlisted</th>
                  <th scope="col" className="py-2 pr-4">Dropped</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {courseSummaries.map((c) => (
                  <tr key={c.courseId}>
                    <td className="py-2.5 pr-4 font-mono whitespace-nowrap text-cyan-300">{c.courseCode}</td>
                    <td className="py-2.5 pr-4 text-white">{c.courseTitle}</td>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-slate-200">
                      {c.enrolledCount}/{c.totalSeats}
                    </td>
                    <td className="py-2.5 pr-4 text-emerald-300">{c.registeredCount}</td>
                    <td className="py-2.5 pr-4 text-amber-300">{c.waitlistedCount}</td>
                    <td className="py-2.5 pr-4 text-slate-400">{c.droppedCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {registrations.length > 0 && (
          <div className="mt-4 text-xs text-slate-400">
            Showing {registrations.length} registration record(s)
            {selectedCourseId ? ' for selected course.' : ' across all courses.'}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-medium text-white">
            Student Search ({studentPagination.total})
          </h2>
          <input
            id="reports-student-search"
            name="studentSearch"
            type="search"
            aria-label="Search students by name or roll number"
            placeholder="Search by name or roll number..."
            value={query}
            onChange={(e) => {
              setStudentPage(1);
              setQuery(e.target.value);
            }}
            className="min-h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white sm:max-w-xs"
          />
        </div>

        {students.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="No matching students"
              description={query ? `No student name or roll number matched "${query}".` : 'No students found.'}
            />
          </div>
        ) : (
          <>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <caption className="sr-only">Student search results</caption>
                <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                  <tr>
                    <th scope="col" className="py-2 pr-4">Roll Number</th>
                    <th scope="col" className="py-2 pr-4">Name</th>
                    <th scope="col" className="py-2 pr-4">Program</th>
                    <th scope="col" className="py-2 pr-4">Sem</th>
                    <th scope="col" className="py-2 pr-4">Fee Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {students.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-4 font-mono whitespace-nowrap text-cyan-300">{s.rollNumber}</td>
                      <td className="py-2.5 pr-4 text-white">{s.name}</td>
                      <td className="py-2.5 pr-4 text-slate-300">{s.program || s.department}</td>
                      <td className="py-2.5 pr-4 text-slate-300">{s.semester}</td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        <StatusBadge
                          variant={s.feeDefaulter ? 'danger' : 'success'}
                          label={s.feeDefaulter ? 'Defaulter' : 'Clear'}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                Page {studentPagination.page} of {studentPagination.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={studentPage <= 1}
                  onClick={() => setStudentPage((p) => p - 1)}
                  className="min-h-10 rounded-lg border border-slate-700 px-3.5 py-2 text-slate-200 hover:bg-slate-800 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={studentPage >= studentPagination.totalPages}
                  onClick={() => setStudentPage((p) => p + 1)}
                  className="min-h-10 rounded-lg border border-slate-700 px-3.5 py-2 text-slate-200 hover:bg-slate-800 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmCloseWindow)}
        title="Close Registration Window?"
        message={
          confirmCloseWindow
            ? `Are you sure you want to close course registration for Semester ${confirmCloseWindow.semester}? Students will immediately be blocked from registering.`
            : ''
        }
        confirmLabel="Close Window"
        destructive
        onConfirm={() => {
          const sem = confirmCloseWindow.semester;
          setConfirmCloseWindow(null);
          applyWindowToggle(sem, false);
        }}
        onCancel={() => setConfirmCloseWindow(null)}
      />
    </section>
  );
}
