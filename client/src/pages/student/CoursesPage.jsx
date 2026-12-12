import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorAlert from '../../components/ErrorAlert.jsx';
import { TableSkeleton } from '../../components/Skeleton.jsx';

export default function CoursesPage() {
  const { toast } = useToast();
  const [courses, setCourses] = useState([]);
  const [myRegs, setMyRegs] = useState([]);
  const [totalCredits, setTotalCredits] = useState(0);
  const [slot, setSlot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyCourseId, setBusyCourseId] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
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

  async function confirmDrop() {
    if (!dropTarget) return;
    const { regId, courseId } = dropTarget;
    setDropTarget(null);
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
    <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-white">Courses &amp; Registration</h1>
          {slot && (
            <p className="mt-1 text-xs text-slate-400">
              Your registration slot: {new Date(slot.slotStart).toLocaleString()}
            </p>
          )}
        </div>
        <span className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-sm font-medium text-cyan-300">
          Registered Credits: {totalCredits} / 18
        </span>
      </div>

      <ErrorAlert message={error} onRetry={loadCourses} />

      {courses.length === 0 ? (
        <EmptyState
          title="No courses available for your semester"
          description="Courses offered for your current semester will appear here once opened by the registrar."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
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
                    <td className="py-3 pr-4 font-mono whitespace-nowrap text-cyan-300">{course.code}</td>
                    <td className="py-3 pr-4 font-medium text-white">{course.title}</td>
                    <td className="py-3 pr-4 text-slate-300">{course.creditHours}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <span className={lowSeats ? 'font-medium text-amber-300' : 'text-slate-200'}>
                        {course.enrolledCount}/{course.totalSeats} ({course.remainingSeats} left)
                      </span>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      {reg && reg.status !== 'dropped' ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            setDropTarget({
                              regId: reg.id,
                              courseId: course.id,
                              code: course.code,
                              title: course.title,
                              status: reg.status,
                            })
                          }
                          className="min-h-10 rounded-lg bg-rose-500/20 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/30 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isBusy ? 'Dropping...' : `Drop (${reg.status})`}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRegister(course.id)}
                          className="min-h-10 rounded-lg bg-cyan-500/20 px-3 py-2 text-xs font-medium text-cyan-300 hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isBusy
                            ? 'Registering...'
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
      )}

      <ConfirmDialog
        open={Boolean(dropTarget)}
        title="Drop Course?"
        message={
          dropTarget
            ? `Are you sure you want to drop ${dropTarget.code} (${dropTarget.title})? If waitlisted students are queued, your seat will automatically be given to the next student.`
            : ''
        }
        confirmLabel="Drop Course"
        destructive
        onConfirm={confirmDrop}
        onCancel={() => setDropTarget(null)}
      />
    </section>
  );
}
