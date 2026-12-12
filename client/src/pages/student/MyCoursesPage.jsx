import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookMarked, BookOpen, Clock } from 'lucide-react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/Card.jsx';
import Button from '../../components/Button.jsx';
import ProgressBar from '../../components/ProgressBar.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '../../components/Table.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorAlert from '../../components/ErrorAlert.jsx';
import { TableSkeleton } from '../../components/Skeleton.jsx';
import { formatDateTime } from '../../utils/formatDate.js';

export default function MyCoursesPage() {
  const { toast } = useToast();
  const [registrations, setRegistrations] = useState([]);
  const [totalCredits, setTotalCredits] = useState(0);
  const [maxCredits, setMaxCredits] = useState(18);
  const [loading, setLoading] = useState(true);
  const [droppingId, setDroppingId] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [error, setError] = useState('');

  const loadMyCourses = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get('/api/registrations/my');
      setRegistrations(data.registrations || []);
      setTotalCredits(data.totalCreditHours || 0);
      setMaxCredits(data.maxCreditHours || 18);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMyCourses();
  }, [loadMyCourses]);

  async function confirmDrop() {
    if (!dropTarget) return;
    const target = dropTarget;
    setDropTarget(null);
    setDroppingId(target.id);
    try {
      const res = await api.delete(`/api/registrations/${target.id}`);
      toast.success(res.message);
      await loadMyCourses();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDroppingId(null);
    }
  }

  if (loading) {
    return <TableSkeleton rows={5} />;
  }

  const activeRegs = registrations.filter((r) => r.status !== 'dropped');
  const droppedRegs = registrations.filter((r) => r.status === 'dropped');

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Courses"
        description="Review your registered and waitlisted course enrollments for the current semester."
        actions={
          <Link
            to="/student/courses"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#12355B] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0E2A48]"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>Browse Course Registration</span>
          </Link>
        }
      />

      <ErrorAlert message={error} onRetry={loadMyCourses} />

      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-heading text-base font-bold text-[#0F172A]">
              Enrolled Credit Summary
            </h2>
            <p className="text-xs text-[#475569]">
              {activeRegs.filter((r) => r.status === 'registered').length} registered ·{' '}
              {activeRegs.filter((r) => r.status === 'waitlisted').length} waitlisted
              {droppedRegs.length > 0 ? ` · ${droppedRegs.length} dropped` : ''}
            </p>
          </div>
          <div className="w-full sm:w-64">
            <ProgressBar
              value={totalCredits}
              max={maxCredits}
              label="Active Credits"
              hint={`${totalCredits} / ${maxCredits} cr`}
              tone={totalCredits >= maxCredits ? 'warning' : 'navy'}
            />
          </div>
        </div>
      </Card>

      {registrations.length === 0 ? (
        <Card>
          <EmptyState
            icon={BookMarked}
            title="You are not enrolled in any courses yet"
            description="Visit Course Registration to enroll in open courses for your semester."
            action={
              <Link
                to="/student/courses"
                className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#12355B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0E2A48]"
              >
                <span>Open Course Registration</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />
        </Card>
      ) : (
        <Table>
          <TableHead>
            <tr>
              <TableHeaderCell>Course Code</TableHeaderCell>
              <TableHeaderCell>Title</TableHeaderCell>
              <TableHeaderCell>Credits</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
              <TableHeaderCell>Updated</TableHeaderCell>
              <TableHeaderCell>Action</TableHeaderCell>
            </tr>
          </TableHead>
          <TableBody>
            {registrations.map((reg) => {
              const isDropping = droppingId === reg.id;
              return (
                <TableRow key={reg.id}>
                  <TableCell className="font-mono font-semibold whitespace-nowrap text-[#12355B]">
                    {reg.code}
                  </TableCell>
                  <TableCell className="font-medium">{reg.title}</TableCell>
                  <TableCell className="whitespace-nowrap text-[#475569]">
                    {reg.creditHours} cr
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <StatusBadge status={reg.status} label={reg.status} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-[#475569]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatDateTime(reg.createdAt)}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {reg.status !== 'dropped' ? (
                      <Button
                        variant="danger"
                        size="sm"
                        loading={isDropping}
                        disabled={droppingId !== null}
                        onClick={() => setDropTarget(reg)}
                      >
                        {isDropping ? 'Dropping...' : 'Drop'}
                      </Button>
                    ) : (
                      <Link
                        to="/student/courses"
                        className="text-xs font-semibold text-[#12355B] hover:underline"
                      >
                        Re-register →
                      </Link>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <ConfirmDialog
        open={Boolean(dropTarget)}
        title="Drop Course?"
        message={
          dropTarget
            ? `Are you sure you want to drop ${dropTarget.code} (${dropTarget.title})? If waitlisted students are queued, your seat will automatically promote the next student.`
            : ''
        }
        confirmLabel="Drop Course"
        destructive
        onConfirm={confirmDrop}
        onCancel={() => setDropTarget(null)}
      />
    </div>
  );
}
