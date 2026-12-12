import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { CardSkeleton } from '../../components/Skeleton.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function DashboardPage() {
  const { user, registrationSlot } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [challan, setChallan] = useState(null);
  const [regsData, setRegsData] = useState(null);
  const [cgpaData, setCgpaData] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [ov, regs, cgpa, notifs] = await Promise.all([
          api.get('/api/overview', { skipAuth: true }),
          api.get('/api/registrations/my'),
          api.get('/api/results/cgpa'),
          api.get('/api/notifications'),
        ]);
        const myChallan = await api.get('/api/fees/my-challan').catch(() => null);
        if (!active) return;
        setOverview(ov);
        setRegsData(regs);
        setCgpaData(cgpa);
        setNotifications(notifs.notifications || []);
        setChallan(myChallan);
      } catch (err) {
        if (active) {
          setError(err.message);
          toast.error(err.message);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  async function markRead(id) {
    try {
      await api.patch(`/api/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch (err) {
      toast.error(err.message);
    }
  }

  if (loading) {
    return <CardSkeleton count={6} />;
  }

  const slot = regsData?.slot || registrationSlot;
  const windows = overview?.registrationWindows || [];

  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-white">Student Dashboard</h1>
            <p className="mt-1 text-sm text-slate-300">
              {user?.name} ({user?.rollNumber}) · Semester {user?.semester} · {user?.department}
            </p>
          </div>
          <StatusBadge
            ok={!user?.isDefaulter && challan?.status === 'paid'}
            variant={challan?.status === 'paid' ? 'success' : 'warning'}
            label={challan?.status === 'paid' ? 'Fee Cleared' : `Fee ${challan?.status || 'Pending'}`}
          />
        </div>

        {slot && (
          <div className="mt-4 rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-3 text-xs text-cyan-200">
            <strong>Your Registration Slot:</strong> {new Date(slot.slotStart).toLocaleString()} –{' '}
            {new Date(slot.slotEnd).toLocaleTimeString()}
          </div>
        )}

        {error && (
          <div role="alert" className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
            {error}
          </div>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link to="/student/courses" className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 hover:border-cyan-500/50">
            <div className="text-xs uppercase tracking-wider text-slate-400">Registered Credits</div>
            <div className="mt-1 text-xl font-semibold text-white">
              {regsData?.totalCreditHours ?? 0} / {regsData?.maxCreditHours ?? 18}
            </div>
          </Link>

          <Link to="/student/results" className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 hover:border-cyan-500/50">
            <div className="text-xs uppercase tracking-wider text-slate-400">Cumulative CGPA</div>
            <div className="mt-1 text-xl font-semibold text-cyan-300">
              {cgpaData?.cgpa ?? '0.00'}
            </div>
          </Link>

          <Link to="/student/fees" className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 hover:border-cyan-500/50">
            <div className="text-xs uppercase tracking-wider text-slate-400">Fee Challan</div>
            <div className="mt-1 text-lg font-semibold capitalize text-white">
              {challan?.status || 'None'}
            </div>
          </Link>

          <Link to="/student/exams" className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 hover:border-cyan-500/50">
            <div className="text-xs uppercase tracking-wider text-slate-400">Notifications</div>
            <div className="mt-1 text-xl font-semibold text-white">
              {notifications.filter((n) => !n.isRead).length} unread
            </div>
          </Link>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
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

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
          <h2 className="text-lg font-medium text-white">Recent Notifications</h2>
          {notifications.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">No notifications yet.</p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {notifications.slice(0, 5).map((n) => (
                <li
                  key={n.id}
                  className={`flex items-start justify-between gap-3 rounded-lg border p-3 text-xs ${
                    n.isRead
                      ? 'border-slate-800 bg-slate-950/40 text-slate-400'
                      : 'border-cyan-500/30 bg-cyan-500/10 text-slate-100'
                  }`}
                >
                  <span>{n.message}</span>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      className="shrink-0 rounded bg-slate-800 px-2 py-1 text-cyan-300 hover:bg-slate-700"
                    >
                      Mark read
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
