import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorAlert from '../../components/ErrorAlert.jsx';
import { CardSkeleton } from '../../components/Skeleton.jsx';

export default function AdminDashboardPage() {
  const { toast } = useToast();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get('/api/admin/stats');
      setStats(data);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  if (loading) {
    return <CardSkeleton count={4} />;
  }

  return (
    <section className="space-y-6">
      <ErrorAlert message={error} onRetry={loadStats} />

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        <h1 className="text-2xl font-semibold text-white">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-slate-400">
          CampusFlow real-time enrollment, fee clearance, and capacity summary.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            to="/admin/reports"
            className="min-h-24 rounded-lg border border-slate-800 bg-slate-950/60 p-4 transition hover:border-cyan-500/40"
          >
            <div className="text-xs uppercase tracking-wider text-slate-400">Total Students</div>
            <div className="mt-1 text-2xl font-semibold text-white">{stats?.totalStudents ?? 0}</div>
          </Link>

          <Link
            to="/admin/challans"
            className="min-h-24 rounded-lg border border-slate-800 bg-slate-950/60 p-4 transition hover:border-cyan-500/40"
          >
            <div className="text-xs uppercase tracking-wider text-slate-400">Challans Paid vs Unpaid</div>
            <div className="mt-1 text-2xl font-semibold text-white">
              <span className="text-emerald-300">{stats?.challans?.paid ?? 0}</span>
              <span className="mx-1 text-slate-500">/</span>
              <span className="text-amber-300">{stats?.challans?.unpaid ?? 0}</span>
            </div>
          </Link>

          <Link
            to="/admin/reports"
            className="min-h-24 rounded-lg border border-slate-800 bg-slate-950/60 p-4 transition hover:border-cyan-500/40"
          >
            <div className="text-xs uppercase tracking-wider text-slate-400">Registrations Today</div>
            <div className="mt-1 text-2xl font-semibold text-cyan-300">{stats?.registrationsToday ?? 0}</div>
          </Link>

          <Link
            to="/admin/courses"
            className="min-h-24 rounded-lg border border-slate-800 bg-slate-950/60 p-4 transition hover:border-cyan-500/40"
          >
            <div className="text-xs uppercase tracking-wider text-slate-400">Courses Nearly Full</div>
            <div className="mt-1 text-2xl font-semibold text-rose-300">
              {stats?.nearlyFullCourses?.length ?? 0}
            </div>
          </Link>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        <h2 className="text-lg font-medium text-white">Courses Nearly Full</h2>
        {!stats?.nearlyFullCourses || stats.nearlyFullCourses.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="No courses near capacity"
              description="Courses with 2 or fewer seats left or 80%+ occupancy will appear here."
            />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[500px] text-left text-sm">
              <caption className="sr-only">Courses approaching seat capacity</caption>
              <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <tr>
                  <th scope="col" className="py-2 pr-4">Code</th>
                  <th scope="col" className="py-2 pr-4">Course</th>
                  <th scope="col" className="py-2 pr-4">Enrolled</th>
                  <th scope="col" className="py-2 pr-4">Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {stats.nearlyFullCourses.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-4 font-mono whitespace-nowrap text-cyan-300">{c.code}</td>
                    <td className="py-2.5 pr-4 text-white">{c.title}</td>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-slate-200">
                      {c.enrolledCount} / {c.totalSeats}
                    </td>
                    <td className="py-2.5 pr-4 font-semibold whitespace-nowrap text-amber-300">
                      {c.remainingSeats} left
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
