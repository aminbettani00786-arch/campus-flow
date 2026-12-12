import { useCallback, useEffect, useState } from 'react';
import { api, getStoredToken } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { TableSkeleton } from '../../components/Skeleton.jsx';

export default function AdminCoursesPage() {
  const { toast } = useToast();
  const [courses, setCourses] = useState([]);
  const [seatEdits, setSeatEdits] = useState({});
  const [loading, setLoading] = useState(true);
  const [newCourse, setNewCourse] = useState({
    code: '',
    title: '',
    creditHours: 3,
    semester: 6,
    department: 'Computing',
    totalSeats: 30,
  });

  const loadCourses = useCallback(async () => {
    try {
      const data = await api.get('/api/courses?limit=50');
      setCourses(data.courses || []);
      const seats = {};
      for (const c of data.courses || []) seats[c.id] = c.totalSeats;
      setSeatEdits(seats);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  async function handleAddCourse(e) {
    e.preventDefault();
    try {
      const data = await api.post('/api/admin/courses', {
        ...newCourse,
        creditHours: Number(newCourse.creditHours),
        semester: Number(newCourse.semester),
        totalSeats: Number(newCourse.totalSeats),
      });
      toast.success(data.message);
      setNewCourse({ code: '', title: '', creditHours: 3, semester: 6, department: 'Computing', totalSeats: 30 });
      await loadCourses();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleSaveSeats(courseId) {
    try {
      const data = await api.patch(`/api/admin/courses/${courseId}`, {
        totalSeats: Number(seatEdits[courseId]),
      });
      toast.success(data.message);
      await loadCourses();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function downloadRegistrationsCsv() {
    try {
      const res = await fetch('/api/admin/registrations/export', {
        headers: { Authorization: `Bearer ${getStoredToken()}` },
      });
      if (!res.ok) throw new Error('CSV export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'registrations-export.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Exported registrations CSV.');
    } catch (err) {
      toast.error(err.message);
    }
  }

  if (loading) return <TableSkeleton rows={6} />;

  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-white">Manage Courses &amp; Seats</h1>
          <button
            type="button"
            onClick={downloadRegistrationsCsv}
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
          >
            Export Registrations CSV
          </button>
        </div>

        <form onSubmit={handleAddCourse} className="mt-5 grid gap-3 sm:grid-cols-6">
          <input
            type="text"
            aria-label="Course code"
            placeholder="Code (e.g. CSC499)"
            value={newCourse.code}
            onChange={(e) => setNewCourse((p) => ({ ...p, code: e.target.value }))}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            required
          />
          <input
            type="text"
            aria-label="Course title"
            placeholder="Title"
            value={newCourse.title}
            onChange={(e) => setNewCourse((p) => ({ ...p, title: e.target.value }))}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white sm:col-span-2"
            required
          />
          <input
            type="number"
            aria-label="Semester"
            min="1"
            max="8"
            value={newCourse.semester}
            onChange={(e) => setNewCourse((p) => ({ ...p, semester: e.target.value }))}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            required
          />
          <input
            type="number"
            aria-label="Total seats"
            min="0"
            value={newCourse.totalSeats}
            onChange={(e) => setNewCourse((p) => ({ ...p, totalSeats: e.target.value }))}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            required
          />
          <button
            type="submit"
            className="rounded-lg bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            Add Course
          </button>
        </form>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">All offered courses</caption>
            <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
              <tr>
                <th scope="col" className="py-2 pr-4">Code</th>
                <th scope="col" className="py-2 pr-4">Title</th>
                <th scope="col" className="py-2 pr-4">Sem</th>
                <th scope="col" className="py-2 pr-4">Enrolled</th>
                <th scope="col" className="py-2 pr-4">Total Seats</th>
                <th scope="col" className="py-2 pr-4">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {courses.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 pr-4 font-mono text-cyan-300">{c.code}</td>
                  <td className="py-2.5 pr-4 text-white">{c.title}</td>
                  <td className="py-2.5 pr-4 text-slate-300">{c.semester}</td>
                  <td className="py-2.5 pr-4 text-slate-200">{c.enrolledCount}</td>
                  <td className="py-2.5 pr-4">
                    <input
                      type="number"
                      aria-label={`Total seats for ${c.code}`}
                      min="0"
                      value={seatEdits[c.id] ?? c.totalSeats}
                      onChange={(e) => setSeatEdits((p) => ({ ...p, [c.id]: e.target.value }))}
                      className="w-20 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                    />
                  </td>
                  <td className="py-2.5 pr-4">
                    <button
                      type="button"
                      onClick={() => handleSaveSeats(c.id)}
                      className="rounded bg-slate-800 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-slate-700"
                    >
                      Save Seats
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
