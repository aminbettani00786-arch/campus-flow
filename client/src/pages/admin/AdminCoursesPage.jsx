import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorAlert from '../../components/ErrorAlert.jsx';
import { TableSkeleton } from '../../components/Skeleton.jsx';

export default function AdminCoursesPage() {
  const { toast } = useToast();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [error, setError] = useState('');
  const [newCourse, setNewCourse] = useState({
    code: '',
    title: '',
    creditHours: 3,
    semester: 6,
    department: 'Computing',
    totalSeats: 30,
  });

  const loadCourses = useCallback(async () => {
    setError('');
    try {
      const data = await api.get('/api/courses?limit=50');
      setCourses(data.courses || []);
    } catch (err) {
      setError(err.message);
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
    setAdding(true);
    try {
      const data = await api.post('/api/admin/courses', {
        ...newCourse,
        creditHours: Number(newCourse.creditHours),
        semester: Number(newCourse.semester),
        totalSeats: Number(newCourse.totalSeats),
      });
      toast.success(data.message);
      setNewCourse({
        code: '',
        title: '',
        creditHours: 3,
        semester: 6,
        department: 'Computing',
        totalSeats: 30,
      });
      await loadCourses();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAdding(false);
    }
  }

  function startEdit(course) {
    setEditingId(course.id);
    setEditForm({
      code: course.code,
      title: course.title,
      creditHours: course.creditHours,
      semester: course.semester,
      department: course.department,
      totalSeats: course.totalSeats,
    });
  }

  async function saveEdit(courseId) {
    setSavingId(courseId);
    try {
      const data = await api.patch(`/api/admin/courses/${courseId}`, {
        code: editForm.code,
        title: editForm.title,
        creditHours: Number(editForm.creditHours),
        semester: Number(editForm.semester),
        department: editForm.department,
        totalSeats: Number(editForm.totalSeats),
      });
      toast.success(data.message);
      setEditingId(null);
      await loadCourses();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingId(null);
    }
  }

  if (loading) return <TableSkeleton rows={6} />;

  return (
    <section className="space-y-6">
      <ErrorAlert message={error} onRetry={loadCourses} />

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        <h1 className="text-2xl font-semibold text-white">Manage Courses</h1>
        <p className="mt-1 text-sm text-slate-400">
          Add courses or edit details and seat limits (waitlisted students promote automatically when seats increase).
        </p>

        <form onSubmit={handleAddCourse} className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
          <div>
            <label htmlFor="new-course-code" className="mb-1 block text-xs text-slate-400">
              Code
            </label>
            <input
              id="new-course-code"
              name="code"
              type="text"
              placeholder="CSC499"
              value={newCourse.code}
              onChange={(e) => setNewCourse((p) => ({ ...p, code: e.target.value }))}
              className="min-h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              required
            />
          </div>
          <div className="lg:col-span-2">
            <label htmlFor="new-course-title" className="mb-1 block text-xs text-slate-400">
              Course Title
            </label>
            <input
              id="new-course-title"
              name="title"
              type="text"
              placeholder="Course Title"
              value={newCourse.title}
              onChange={(e) => setNewCourse((p) => ({ ...p, title: e.target.value }))}
              className="min-h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              required
            />
          </div>
          <div>
            <label htmlFor="new-course-dept" className="mb-1 block text-xs text-slate-400">
              Department
            </label>
            <input
              id="new-course-dept"
              name="department"
              type="text"
              placeholder="Department"
              value={newCourse.department}
              onChange={(e) => setNewCourse((p) => ({ ...p, department: e.target.value }))}
              className="min-h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              required
            />
          </div>
          <div className="flex gap-2">
            <div className="w-1/2">
              <label htmlFor="new-course-sem" className="mb-1 block text-xs text-slate-400">
                Semester
              </label>
              <input
                id="new-course-sem"
                name="semester"
                type="number"
                min="1"
                max="8"
                value={newCourse.semester}
                onChange={(e) => setNewCourse((p) => ({ ...p, semester: e.target.value }))}
                className="min-h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white"
                required
              />
            </div>
            <div className="w-1/2">
              <label htmlFor="new-course-credits" className="mb-1 block text-xs text-slate-400">
                Credits
              </label>
              <input
                id="new-course-credits"
                name="creditHours"
                type="number"
                min="1"
                max="6"
                value={newCourse.creditHours}
                onChange={(e) => setNewCourse((p) => ({ ...p, creditHours: e.target.value }))}
                className="min-h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white"
                required
              />
            </div>
          </div>
          <div>
            <label htmlFor="new-course-seats" className="mb-1 block text-xs text-slate-400">
              Total Seats
            </label>
            <input
              id="new-course-seats"
              name="totalSeats"
              type="number"
              min="0"
              value={newCourse.totalSeats}
              onChange={(e) => setNewCourse((p) => ({ ...p, totalSeats: e.target.value }))}
              className="min-h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              required
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={adding}
              className="min-h-10 w-full rounded-lg bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {adding ? 'Adding...' : 'Add Course'}
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        {courses.length === 0 ? (
          <EmptyState title="No courses found" description="Create your first course above." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <caption className="sr-only">All courses with seat counts and editing controls</caption>
              <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <tr>
                  <th scope="col" className="py-2 pr-3">Code</th>
                  <th scope="col" className="py-2 pr-3">Title</th>
                  <th scope="col" className="py-2 pr-3">Dept</th>
                  <th scope="col" className="py-2 pr-3">Sem</th>
                  <th scope="col" className="py-2 pr-3">Credits</th>
                  <th scope="col" className="py-2 pr-3">Seats (Enrolled / Total)</th>
                  <th scope="col" className="py-2 pr-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {courses.map((c) => {
                  const isEditing = editingId === c.id;
                  const isSaving = savingId === c.id;
                  return (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-3 font-mono whitespace-nowrap text-cyan-300">
                        {isEditing ? (
                          <input
                            type="text"
                            aria-label={`Code for ${c.code}`}
                            value={editForm.code}
                            onChange={(e) => setEditForm((p) => ({ ...p, code: e.target.value }))}
                            className="min-h-9 w-24 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                          />
                        ) : (
                          c.code
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-white">
                        {isEditing ? (
                          <input
                            type="text"
                            aria-label={`Title for ${c.code}`}
                            value={editForm.title}
                            onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
                            className="min-h-9 w-44 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                          />
                        ) : (
                          c.title
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-300">
                        {isEditing ? (
                          <input
                            type="text"
                            aria-label={`Department for ${c.code}`}
                            value={editForm.department}
                            onChange={(e) => setEditForm((p) => ({ ...p, department: e.target.value }))}
                            className="min-h-9 w-28 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                          />
                        ) : (
                          c.department
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-300">
                        {isEditing ? (
                          <input
                            type="number"
                            aria-label={`Semester for ${c.code}`}
                            min="1"
                            max="8"
                            value={editForm.semester}
                            onChange={(e) => setEditForm((p) => ({ ...p, semester: e.target.value }))}
                            className="min-h-9 w-16 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                          />
                        ) : (
                          c.semester
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-300">
                        {isEditing ? (
                          <input
                            type="number"
                            aria-label={`Credits for ${c.code}`}
                            min="1"
                            max="6"
                            value={editForm.creditHours}
                            onChange={(e) => setEditForm((p) => ({ ...p, creditHours: e.target.value }))}
                            className="min-h-9 w-16 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                          />
                        ) : (
                          c.creditHours
                        )}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap text-slate-200">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <span>{c.enrolledCount} /</span>
                            <input
                              type="number"
                              aria-label={`Total seats for ${c.code}`}
                              min="0"
                              value={editForm.totalSeats}
                              onChange={(e) => setEditForm((p) => ({ ...p, totalSeats: e.target.value }))}
                              className="min-h-9 w-20 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                            />
                          </div>
                        ) : (
                          <span>
                            {c.enrolledCount} / {c.totalSeats}{' '}
                            <span className="text-xs text-slate-400">({c.remainingSeats} left)</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        {isEditing ? (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => saveEdit(c.id)}
                              className="min-h-9 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-50"
                            >
                              {isSaving ? 'Saving...' : 'Save'}
                            </button>
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => setEditingId(null)}
                              className="min-h-9 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEdit(c)}
                            className="min-h-9 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-slate-700"
                          >
                            Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
