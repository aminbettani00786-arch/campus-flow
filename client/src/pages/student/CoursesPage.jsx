import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { TableSkeleton } from '../../components/Skeleton.jsx';

export default function CoursesPage() {
  const { toast } = useToast();
  const [courses, setCourses] = useState([]);
  const [myRegs, setMyRegs] = useState([]);
  const [totalCredits, setTotalCredits] = useState(0);
  const [slot, setSlot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyCourseId, setBusyCourseId] = useState(null);
  const [error, setError] = useState('');

  const loadCourses = useCallback(async () => {
    setError('');
    try {
      const [coursesData, regsData] = await Promise.all([
        api.get('/api/courses?limit=50'),
        api.get('/api/registrations/my'),
      ]);
      setCourses(coursesData.courses || []);
      setMyRegs(regsData.registrations || []);
      setTotalCredits(regsData.totalCreditHours || 0);
      setSlot(regsData.slot || null);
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

  async function handleRegister(courseId, joinWaitlist = false) {
    setBusyCourseId(courseId);
    setError('');
    try {
      const data = await api.post('/api/registrations', { courseId, joinWaitlist });
      toast.success(data.message);
      await loadCourses();
    } catch (err) {
      if (err.data?.waitlistOffered && window.confirm(`${err.message}\n\nJoin waitlist now?`)) {
        setBusyCourseId(null);
        return handleRegister(courseId, true);
      }
      setError(err.message);
      toast.error(err.message);
    } finally {
      setBusyCourseId(null);
    }
  }

  async function handleDrop(regId, courseId) {
    setBusyCourseId(courseId);
    setError('');
    try {
      const data = await api.delete(`/api/registrations/${regId}`);
      toast.success(data.message);
      await loadCourses();
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setBusyCourseId(null);
    }
  }

  if (loading) {
    return <TableSkeleton rows={6} />;
  }

  const regByCourse = new Map(myRegs.map((r) => [r.course, r]));

  return (
    <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold text-white">Courses &amp; Registration</h1>
          {slot && (
            <p className="mt-1 text-xs text-slate-400">
              Your registration slot: {new Date(slot.slotStart).toLocaleString()}
            </p>
          )}
        </div>
        <span className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-sm font-medium text-cyan-300">
          Registered Credits: {totalCredits} / 18
        </span>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Available courses for your current semester</caption>
          <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
            <tr>
              <th scope="col" className="py-3 pr-4">Code</th>
              <th scope="col" className="py-3 pr-4">Title</th>
              <th scope="col" className="py-3 pr-4">Credits</th>
              <th scope="col" className="py-3 pr-4">Seats</th>
              <th scope="col" className="py-3 pr-4">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {courses.map((course) => {
              const reg = regByCourse.get(course.id);
              const lowSeats = course.totalSeats <= 5;
              const isBusy = busyCourseId === course.id;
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
                  <td className="py-3 pr-4">
                    {reg && reg.status !== 'dropped' ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDrop(reg.id, course.id)}
                        className="rounded bg-rose-500/20 px-2.5 py-1 text-xs font-medium text-rose-300 hover:bg-rose-500/30 disabled:opacity-50"
                      >
                        {isBusy ? 'Working...' : `Drop (${reg.status})`}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRegister(course.id)}
                        className="rounded bg-cyan-500/20 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-500/30 disabled:opacity-50"
                      >
                        {isBusy
                          ? 'Working...'
                          : course.remainingSeats > 0
                            ? 'Register'
                            : 'Join Waitlist'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
