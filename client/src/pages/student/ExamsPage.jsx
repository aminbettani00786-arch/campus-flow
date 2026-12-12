import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarClock, ClipboardCheck, Printer, Shield } from 'lucide-react';
import { api } from '../../api/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import { Card, CardDescription, CardHeader, CardTitle } from '../../components/Card.jsx';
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
import { formatDate, formatDateTime, formatTime } from '../../utils/formatDate.js';

function getExamWindowState(opensAt, closesAt) {
  const now = Date.now();
  const opensMs = new Date(opensAt).getTime();
  const closesMs = new Date(closesAt).getTime();

  if (now < opensMs) {
    return { status: 'unpaid', label: 'Not yet open', isOpen: false };
  }
  if (now > closesMs) {
    return { status: 'closed', label: 'Ended', isOpen: false };
  }
  return { status: 'open', label: 'Open', isOpen: true };
}

export default function ExamsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'online' ? 'online' : 'datesheet';
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab === 'online' || paramTab === 'datesheet') {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  function selectTab(nextTab) {
    setActiveTab(nextTab);
    setSearchParams(nextTab === 'online' ? { tab: 'online' } : {}, { replace: true });
  }
  const [datesheet, setDatesheet] = useState(null);
  const [onlineExams, setOnlineExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadExams = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ds, online] = await Promise.all([
        api.get('/api/exams/datesheet/my'),
        api.get('/api/exams/online'),
      ]);
      setDatesheet(ds);
      setOnlineExams(online.exams || []);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  if (loading) {
    return <TableSkeleton rows={5} />;
  }

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title="Exams & Quizzes"
          description="Inspect your personalized examination date sheet or enter an active online assessment."
          actions={
            activeTab === 'datesheet' && !datesheet?.blocked && datesheet?.exams?.length > 0 ? (
              <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
                Print Date Sheet
              </Button>
            ) : null
          }
        />
      </div>

      <ErrorAlert message={error} onRetry={loadExams} />

      <div
        role="tablist"
        aria-label="Examination sections"
        className="no-print flex border-b border-[#E2E8F0]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'datesheet'}
          onClick={() => selectTab('datesheet')}
          className={`inline-flex min-h-11 items-center gap-2 border-b-2 px-5 py-2.5 text-sm font-semibold transition ${
            activeTab === 'datesheet'
              ? 'border-[#12355B] text-[#12355B]'
              : 'border-transparent text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          <CalendarClock className="h-4 w-4" aria-hidden="true" />
          <span>Date Sheet</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'online'}
          onClick={() => selectTab('online')}
          className={`inline-flex min-h-11 items-center gap-2 border-b-2 px-5 py-2.5 text-sm font-semibold transition ${
            activeTab === 'online'
              ? 'border-[#12355B] text-[#12355B]'
              : 'border-transparent text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
          <span>Online Exams ({onlineExams.length})</span>
        </button>
      </div>

      {activeTab === 'datesheet' ? (
        <div role="tabpanel" className="space-y-4">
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
                  <CardTitle>Published Examination Date Sheet</CardTitle>
                  <CardDescription>
                    Sorted chronologically for your registered courses.
                  </CardDescription>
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
      ) : (
        <div role="tabpanel" className="space-y-4">
          {onlineExams.length === 0 ? (
            <Card>
              <EmptyState
                icon={ClipboardCheck}
                title="No online exams scheduled"
                description="Online quizzes and MCQ assessments will show up here when configured by faculty."
              />
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {onlineExams.map((ox) => {
                const win = getExamWindowState(ox.opensAt, ox.closesAt);
                return (
                  <Card key={ox.id} className="flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#12355B]">
                          {ox.courseCode} · Semester {ox.semester}
                        </span>
                        <StatusBadge status={win.status} label={win.label} />
                      </div>
                      <h2 className="mt-2 font-heading text-lg font-bold text-[#0F172A]">
                        {ox.title}
                      </h2>
                      <dl className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#475569]">
                        <div>
                          <dt className="font-semibold text-[#0F172A]">Questions</dt>
                          <dd>{ox.questionCount} MCQs</dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-[#0F172A]">Duration</dt>
                          <dd>{ox.durationMinutes} minutes</dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="font-semibold text-[#0F172A]">Window</dt>
                          <dd>
                            {formatDateTime(ox.opensAt)} – {formatDateTime(ox.closesAt)}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="flex justify-end border-t border-[#E2E8F0] pt-4">
                      <Link
                        to={`/student/exams/${ox.id}`}
                        className={`inline-flex min-h-10 items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold transition ${
                          win.isOpen
                            ? 'bg-[#12355B] text-white hover:bg-[#0E2A48]'
                            : 'border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        Take Exam
                      </Link>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
