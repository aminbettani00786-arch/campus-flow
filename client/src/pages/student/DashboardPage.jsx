import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  CalendarClock,
  Clock,
  CreditCard,
} from 'lucide-react';
import { api } from '../../api/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import { Card, CardDescription, CardHeader, CardTitle } from '../../components/Card.jsx';
import StatCard from '../../components/StatCard.jsx';
import Button from '../../components/Button.jsx';
import Alert from '../../components/Alert.jsx';
import ProgressBar from '../../components/ProgressBar.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorAlert from '../../components/ErrorAlert.jsx';
import { CardSkeleton } from '../../components/Skeleton.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { formatDate, formatDateTime } from '../../utils/formatDate.js';

function getSlotStatus(slot) {
  if (!slot) return null;
  const now = Date.now();
  const startMs = new Date(slot.slotStart).getTime();
  const endMs = new Date(slot.slotEnd).getTime();

  if (now < startMs) {
    return {
      status: 'unpaid',
      badge: 'Upcoming',
      headline: `Opens at ${formatDateTime(slot.slotStart)}`,
      detail: `Window closes ${formatDateTime(slot.slotEnd)}. Course registration will unlock automatically at your slot start time.`,
    };
  }
  if (now <= endMs) {
    return {
      status: 'open',
      badge: 'Open Now',
      headline: 'Your slot is open',
      detail: `Active from ${formatDateTime(slot.slotStart)} until ${formatDateTime(slot.slotEnd)}.`,
    };
  }
  return {
    status: 'closed',
    badge: 'Ended',
    headline: `Closed at ${formatDateTime(slot.slotEnd)}`,
    detail: `Your assigned slot ran from ${formatDateTime(slot.slotStart)} to ${formatDateTime(slot.slotEnd)}.`,
  };
}

export default function DashboardPage() {
  const { user, registrationSlot } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [challan, setChallan] = useState(null);
  const [regsData, setRegsData] = useState(null);
  const [cgpaData, setCgpaData] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [markingId, setMarkingId] = useState(null);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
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
      setOverview(ov);
      setRegsData(regs);
      setCgpaData(cgpa);
      setNotifications(notifs.notifications || []);
      setChallan(myChallan);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function markRead(id) {
    setMarkingId(id);
    try {
      await api.patch(`/api/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      toast.success('Notification marked as read.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setMarkingId(null);
    }
  }

  if (loading) {
    return <CardSkeleton count={6} />;
  }

  const slot = regsData?.slot || registrationSlot;
  const slotInfo = getSlotStatus(slot);
  const windows = overview?.registrationWindows || [];
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const totalCredits = regsData?.totalCreditHours ?? 0;
  const maxCredits = regsData?.maxCreditHours ?? 18;
  const challanStatus = challan?.status || 'unpaid';
  const feeUnpaid = !challan || challan.status !== 'paid';

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.name || 'Student'}`}
        description={`${user?.rollNumber || ''} · Semester ${user?.semester} · ${user?.department || ''}`}
        actions={
          <StatusBadge
            status={challan?.status === 'paid' ? 'paid' : challan?.status === 'rejected' ? 'rejected' : 'unpaid'}
            label={challan?.status === 'paid' ? 'Fee Cleared' : `Fee ${challan?.status || 'Unpaid'}`}
          />
        }
      />

      <ErrorAlert message={error} onRetry={loadDashboard} />

      {feeUnpaid && (
        <Alert
          variant={challan?.status === 'rejected' ? 'error' : 'warning'}
          title={
            challan?.status === 'rejected'
              ? 'Fee Challan Rejected — Action Required'
              : 'Fee Challan Unpaid — Course Registration & Exam Entry Blocked'
          }
          message={
            challan
              ? `Challan ${challan.challanNumber} (PKR ${Number(challan.amount).toLocaleString()}) is currently ${challan.status}. Pay your fee challan to unlock registration and date sheet access.`
              : 'No paid fee challan is on record for this semester. Please review your fee status.'
          }
          action={
            <Link
              to="/student/fees"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#12355B] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0E2A48]"
            >
              <span>Go to Fee Challan</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          }
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          to="/student/courses"
          className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition hover:border-[#12355B]/40 hover:ring-2 hover:ring-[#12355B]/15"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                Credits Used
              </p>
              <p className="mt-2 font-heading text-2xl font-bold text-[#0F172A]">
                {totalCredits} <span className="text-base font-normal text-[#475569]">/ {maxCredits}</span>
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#D5E0EC] bg-[#EEF2F7] text-[#12355B]">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-4">
            <ProgressBar
              value={totalCredits}
              max={maxCredits}
              tone={totalCredits >= maxCredits ? 'warning' : 'navy'}
              hint={`${Math.max(0, maxCredits - totalCredits)} cr left`}
            />
          </div>
        </Link>

        <Link to="/student/results" className="block rounded-xl transition hover:ring-2 hover:ring-[#12355B]/15">
          <StatCard
            icon={Award}
            tone="info"
            label="Cumulative CGPA"
            value={cgpaData?.cgpa ?? '0.00'}
            hint={`${cgpaData?.totalCredits ?? 0} graded credits`}
          />
        </Link>

        <Link to="/student/fees" className="block rounded-xl transition hover:ring-2 hover:ring-[#12355B]/15">
          <StatCard
            icon={CreditCard}
            tone={challanStatus === 'paid' ? 'success' : challanStatus === 'rejected' ? 'danger' : 'warning'}
            label="Fee Status"
            value={<span className="capitalize">{challan?.status || 'Unpaid'}</span>}
            hint={challan?.challanNumber || 'View fee challan'}
          />
        </Link>

        <Link to="/student/exams" className="block rounded-xl transition hover:ring-2 hover:ring-[#12355B]/15">
          <StatCard
            icon={Bell}
            tone={unreadCount > 0 ? 'warning' : 'navy'}
            label="Unread Notifications"
            value={unreadCount}
            hint={`${notifications.length} total alerts`}
          />
        </Link>
      </div>

      <Card>
        <CardHeader
          className="mb-3"
          actions={
            slotInfo ? <StatusBadge status={slotInfo.status} label={slotInfo.badge} /> : null
          }
        >
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-[#12355B]" aria-hidden="true" />
            <span>Registration Slot</span>
          </CardTitle>
          <CardDescription>Assigned priority time window for course enrollment.</CardDescription>
        </CardHeader>

        {slotInfo ? (
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <p className="text-sm font-semibold text-[#0F172A]">{slotInfo.headline}</p>
            <p className="mt-1 text-xs text-[#475569]">{slotInfo.detail}</p>
          </div>
        ) : (
          <EmptyState
            icon={Clock}
            title="No registration slot assigned"
            description="Your semester registration time slot will appear here once scheduled."
          />
        )}
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader className="mb-4">
            <CardTitle>Registration Windows</CardTitle>
            <CardDescription>Current enrollment availability by semester.</CardDescription>
          </CardHeader>
          {windows.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No registration windows configured"
              description="Check back when the registrar opens term enrollment."
            />
          ) : (
            <ul className="space-y-2.5">
              {windows.map((w) => (
                <li
                  key={w.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm"
                >
                  <div>
                    <div className="font-semibold text-[#0F172A]">Semester {w.semester}</div>
                    <div className="text-xs text-[#475569]">
                      {formatDate(w.startTime)} to {formatDate(w.endTime)}
                    </div>
                  </div>
                  <StatusBadge status={w.isOpen ? 'open' : 'closed'} label={w.isOpen ? 'Open' : 'Closed'} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader className="mb-4">
            <CardTitle>Recent Notifications</CardTitle>
            <CardDescription>Exam updates, waitlist promotions, and administrative notices.</CardDescription>
          </CardHeader>
          {notifications.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="You are all caught up"
              description="Schedule revisions, waitlist promotions, and published result alerts will appear here."
            />
          ) : (
            <ul className="space-y-2.5">
              {notifications.slice(0, 5).map((n) => (
                <li
                  key={n.id}
                  className={`flex flex-wrap items-start justify-between gap-3 rounded-lg border px-4 py-3 text-xs ${
                    n.isRead
                      ? 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]'
                      : 'border-blue-200 bg-blue-50/70 text-[#0F172A]'
                  }`}
                >
                  <span className="flex-1 leading-relaxed">{n.message}</span>
                  {!n.isRead && (
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={markingId === n.id}
                      onClick={() => markRead(n.id)}
                    >
                      Mark read
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
