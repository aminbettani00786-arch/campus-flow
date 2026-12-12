import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BookOpen, CalendarCheck, Receipt, Users } from 'lucide-react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import { Card, CardDescription, CardHeader, CardTitle } from '../../components/Card.jsx';
import StatCard from '../../components/StatCard.jsx';
import ProgressBar from '../../components/ProgressBar.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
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

  const nearlyFull = stats?.nearlyFullCourses || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        description="Real-time overview of student enrollment, tuition clearance, and course seat capacity."
      />

      <ErrorAlert message={error} onRetry={loadStats} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/admin/students" className="block rounded-xl transition hover:ring-2 hover:ring-[#12355B]/20">
          <StatCard
            icon={Users}
            tone="navy"
            label="Total Students"
            value={stats?.totalStudents ?? 0}
            hint="View student directory"
          />
        </Link>

        <Link to="/admin/challans" className="block rounded-xl transition hover:ring-2 hover:ring-[#12355B]/20">
          <StatCard
            icon={Receipt}
            tone="success"
            label="Challans Paid vs Unpaid"
            value={
              <span>
                <span className="text-[#15803D]">{stats?.challans?.paid ?? 0}</span>
                <span className="mx-1.5 text-[#94A3B8]">/</span>
                <span className="text-[#B45309]">{stats?.challans?.unpaid ?? 0}</span>
              </span>
            }
            hint="Review challan ledger"
          />
        </Link>

        <Link to="/admin/reports" className="block rounded-xl transition hover:ring-2 hover:ring-[#12355B]/20">
          <StatCard
            icon={CalendarCheck}
            tone="info"
            label="Registrations Today"
            value={stats?.registrationsToday ?? 0}
            hint="Inspect enrollment reports"
          />
        </Link>

        <Link to="/admin/courses" className="block rounded-xl transition hover:ring-2 hover:ring-[#12355B]/20">
          <StatCard
            icon={AlertTriangle}
            tone={nearlyFull.length > 0 ? 'warning' : 'navy'}
            label="Courses Nearly Full"
            value={nearlyFull.length}
            hint="Adjust course seat limits"
          />
        </Link>
      </div>

      <Card>
        <CardHeader
          className="mb-4"
          actions={
            <Link
              to="/admin/courses"
              className="text-xs font-semibold text-[#12355B] hover:underline"
            >
              Manage all courses →
            </Link>
          }
        >
          <CardTitle>Courses Nearly Full</CardTitle>
          <CardDescription>
            Offerings with 2 or fewer seats remaining or 80%+ seat occupancy.
          </CardDescription>
        </CardHeader>

        {nearlyFull.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No courses near capacity"
            description="Courses with 2 or fewer seats left or 80%+ occupancy will appear here."
          />
        ) : (
          <ul className="space-y-3">
            {nearlyFull.map((c) => {
              const isFull = c.remainingSeats <= 0;
              return (
                <li
                  key={c.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-bold text-[#12355B]">
                        {c.code}
                      </span>
                      <p className="font-semibold text-[#0F172A]">{c.title}</p>
                    </div>
                    <StatusBadge
                      status={isFull ? 'closed' : 'waitlisted'}
                      label={isFull ? '0 seats left' : `${c.remainingSeats} of ${c.totalSeats} left`}
                    />
                  </div>
                  <div className="mt-3">
                    <ProgressBar
                      value={c.enrolledCount}
                      max={c.totalSeats}
                      tone={isFull ? 'danger' : 'warning'}
                      hint={`${c.enrolledCount} / ${c.totalSeats} enrolled`}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
