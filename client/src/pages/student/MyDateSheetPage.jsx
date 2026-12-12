import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Printer, Shield } from 'lucide-react';
import { api } from '../../api/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import { Card, CardDescription, CardTitle } from '../../components/Card.jsx';
import Button from '../../components/Button.jsx';
import Alert from '../../components/Alert.jsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '../../components/Table.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorAlert from '../../components/ErrorAlert.jsx';
import { TableSkeleton } from '../../components/Skeleton.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { formatDate, formatTime } from '../../utils/formatDate.js';

export default function MyDateSheetPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [datesheet, setDatesheet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDateSheet = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const ds = await api.get('/api/exams/datesheet/my');
      setDatesheet(ds);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDateSheet();
  }, [loadDateSheet]);

  if (loading) {
    return <TableSkeleton rows={5} />;
  }

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title="My Date Sheet"
          description="Your personalized examination timetable generated from your registered courses."
          actions={
            !datesheet?.blocked && datesheet?.exams?.length > 0 ? (
              <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
                Print Date Sheet
              </Button>
            ) : null
          }
        />
      </div>

      <ErrorAlert message={error} onRetry={loadDateSheet} />

      <div className="hidden print:block border-b border-[#CBD5E1] pb-4 mb-4">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-[#12355B]" aria-hidden="true" />
          <h1 className="font-heading text-xl font-bold text-[#12355B]">
            CampusFlow University — Personal Exam Date Sheet
          </h1>
        </div>
        <p className="mt-1 text-xs text-[#475569]">
          {user?.name} ({user?.rollNumber}) · Semester {user?.semester} · {user?.department}
        </p>
      </div>

      {datesheet?.blocked ? (
        <Alert
          variant="error"
          title="Exam entry blocked: fee unpaid"
          message={datesheet.message || 'Exam entry blocked: fee unpaid'}
          action={
            <Link
              to="/student/fees"
              className="inline-flex min-h-9 items-center rounded-lg bg-[#12355B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0E2A48]"
            >
              Pay Fee Challan
            </Link>
          }
        />
      ) : !datesheet?.exams || datesheet.exams.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarClock}
            title="No published exams on your date sheet"
            description="Your personalized exam schedule will appear here once published by administration."
          />
        </Card>
      ) : (
        <Card padding="p-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] p-5 sm:p-6">
            <div>
              <CardTitle>Published Examination Schedule</CardTitle>
              <CardDescription>Sorted chronologically for your active registrations.</CardDescription>
            </div>
            <div className="no-print">
              <Button variant="secondary" size="sm" icon={Printer} onClick={() => window.print()}>
                Print
              </Button>
            </div>
          </div>

          <Table className="rounded-none border-0 shadow-none">
            <TableHead>
              <tr>
                <TableHeaderCell>Date</TableHeaderCell>
                <TableHeaderCell>Time</TableHeaderCell>
                <TableHeaderCell>Course</TableHeaderCell>
                <TableHeaderCell>Room</TableHeaderCell>
                <TableHeaderCell>Marks</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
              </tr>
            </TableHead>
            <TableBody>
              {datesheet.exams.map((ex) => (
                <TableRow key={ex.id}>
                  <TableCell className="font-medium whitespace-nowrap">
                    {formatDate(ex.date)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-[#475569]">
                    {formatTime(ex.startTime)} ({ex.durationMinutes} min)
                  </TableCell>
                  <TableCell>
                    <div className="font-mono text-xs font-semibold text-[#12355B]">
                      {ex.courseCode}
                    </div>
                    <div className="font-medium text-[#0F172A]">{ex.title}</div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-semibold text-[#0F172A]">
                    {ex.room}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-[#475569]">
                    {ex.totalMarks}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {Boolean(ex.isRevised) ? (
                      <StatusBadge status="revised" label="Revised" />
                    ) : (
                      <StatusBadge status="published" label="Scheduled" />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
