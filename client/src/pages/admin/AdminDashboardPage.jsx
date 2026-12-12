import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { CardSkeleton } from '../../components/Skeleton.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AdminDashboardPage() {
  const { toast } = useToast();
  const [stats, setStats] = useState(null);
  const [windows, setWindows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setError('');
    try {
      const [statsRes, overviewRes] = await Promise.all([
        api.get('/api/admin/stats'),
        api.get('/api/overview', { skipAuth: true }),
      ]);
      setStats(statsRes);
      setWindows(overviewRes.registrationWindows || []);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function toggleWindow(semester, currentOpen) {
    try {
      const data = await api.patch('/api/admin/window', { semester, isOpen: !currentOpen });
      toast.success(data.message);
      await loadData();
    } catch (err) {
      toast.error(err.message);
    }
  }

  if (loading) {
    return <CardSkeleton count={4} />;
  }

  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <h1 className="text-2xl font-semibold text-white">Admin Overview</h1>
        <p className="mt-1 text-sm text-slate-400">
          CampusFlow live operational metrics and registration window controls.
        </p>

        {error && (
          <div role="alert" className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
            {error}
          </div>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
            <div className="text-xs uppercase tracking-wider text-slate-400">Total Students</div>
            <div className="mt-1 text-2xl font-semibold text-white">{stats?.totalStudents ?? 0}</div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
            <div className="text-xs uppercase tracking-wider text-slate-400">Challans Paid / Unpaid</div>
            <div className="mt-1 text-2xl font-semibold text-white">
              <span className="text-emerald-300">{stats?.challans?.paid ?? 0}</span> /{' '}
              <span className="text-amber-300">{stats?.challans?.unpaid ?? 0}</span>
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
            <div className="text-xs uppercase tracking-wider text-slate-400">Registrations Today</div>
            <div className="mt-1 text-2xl font-semibold text-cyan-300">{stats?.registrationsToday ?? 0}</div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
            <div className="text-xs uppercase tracking-wider text-slate-400">Nearly Full Courses</div>
            <div className="mt-1 text-2xl font-semibold text-rose-300">
              {stats?.nearlyFullCourses?.length ?? 0}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
          <h2 className="text-lg font-medium text-white">Registration Windows</h2>
          <div className="mt-4 space-y-3">
            {windows.map((w) => (
              <div
                key={w.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-sm"
              >
                <div>
                  <div className="font-medium text-white">Semester {w.semester}</div>
                  <div className="text-xs text-slate-400">
                    {w.startTime.slice(0, 10)} to {w.endTime.slice(0, 10)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge ok={Boolean(w.isOpen)} label={w.isOpen ? 'Open' : 'Closed'} />
                  <button
                    type="button"
                    onClick={() => toggleWindow(w.semester, Boolean(w.isOpen))}
                    className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  >
                    {w.isOpen ? 'Close' : 'Open'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
          <h2 className="text-lg font-medium text-white">Nearly Full Courses</h2>
          {stats?.nearlyFullCourses?.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">No courses near capacity.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {stats?.nearlyFullCourses?.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm"
                >
                  <div>
                    <span className="font-mono text-cyan-300">{c.code}</span>{' '}
                    <span className="font-medium text-white">{c.title}</span>
                  </div>
                  <span className="text-xs font-semibold text-amber-200">
                    {c.enrolledCount}/{c.totalSeats} ({c.remainingSeats} left)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
