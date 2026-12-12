import { useCallback, useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Users } from 'lucide-react';
import { api } from '../../api/api.js';
import { downloadAuthenticatedCsv } from '../../api/downloadCsv.js';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import { Card, CardDescription, CardHeader, CardTitle } from '../../components/Card.jsx';
import Button from '../../components/Button.jsx';
import { Input, Select } from '../../components/FormFields.jsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TablePagination,
  TableRow,
} from '../../components/Table.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorAlert from '../../components/ErrorAlert.jsx';
import { TableSkeleton } from '../../components/Skeleton.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AdminReportsPage() {
  const { toast } = useToast();
  const [windows, setWindows] = useState([]);
  const [courseSummaries, setCourseSummaries] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [registrations, setRegistrations] = useState([]);

  const [query, setQuery] = useState('');
  const [studentPage, setStudentPage] = useState(1);
  const [students, setStudents] = useState([]);
  const [studentPagination, setStudentPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  const [loading, setLoading] = useState(true);
  const [togglingSem, setTogglingSem] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [confirmWindowToggle, setConfirmWindowToggle] = useState(null);
  const [error, setError] = useState('');
  const [studentsError, setStudentsError] = useState('');

  const loadReports = useCallback(async () => {
    setError('');
    try {
      const regUrl = selectedCourseId
        ? `/api/admin/registrations?courseId=${selectedCourseId}`
        : '/api/admin/registrations';
      const [ovRes, regRes] = await Promise.all([
        api.get('/api/overview', { skipAuth: true }),
        api.get(regUrl),
      ]);
      setWindows(ovRes.registrationWindows || []);
      setCourseSummaries(regRes.courses || []);
      setRegistrations(regRes.registrations || []);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedCourseId]);

  const loadStudents = useCallback(async () => {
    setStudentsError('');
    try {
      const qs = new URLSearchParams({ page: String(studentPage), limit: '10' });
      if (query.trim()) qs.set('q', query.trim());
      const data = await api.get(`/api/admin/students?${qs.toString()}`);
      setStudents(data.students || []);
      setStudentPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setStudentsError(err.message);
      toast.error(err.message);
    }
  }, [studentPage, query]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  async function applyWindowToggle(semester, nextIsOpen) {
    setTogglingSem(semester);
    try {
      const data = await api.patch('/api/admin/window', { semester, isOpen: nextIsOpen });
      toast.success(data.message);
      await loadReports();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTogglingSem(null);
    }
  }

  async function handleExportRegistrations() {
    setExporting(true);
    try {
      const url = selectedCourseId
        ? `/api/admin/registrations/export?courseId=${selectedCourseId}`
        : '/api/admin/registrations/export';
      await downloadAuthenticatedCsv(url, 'registrations-export.csv');
      toast.success('Registrations CSV exported.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExporting(false);
    }
  }

  if (loading) return <TableSkeleton rows={6} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Registration Window & Reports"
        description="Control semester registration windows, track per-course enrollments, export CSVs, and search students."
        actions={
          <Button
            variant="secondary"
            icon={Download}
            loading={exporting}
            onClick={handleExportRegistrations}
          >
            {exporting ? 'Exporting...' : 'Export Registrations CSV'}
          </Button>
        }
      />

      <ErrorAlert message={error} onRetry={loadReports} />

      <Card>
        <CardHeader className="mb-4">
          <CardTitle>Semester Registration Windows</CardTitle>
          <CardDescription>Toggle course registration availability per semester.</CardDescription>
        </CardHeader>

        {windows.length === 0 ? (
          <EmptyState
            icon={FileSpreadsheet}
            title="No registration windows configured"
            description="No semester registration schedules exist in the database."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {windows.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm"
              >
                <div>
                  <div className="mb-1.5 font-semibold text-[#0F172A]">Semester {w.semester}</div>
                  <StatusBadge
                    status={w.isOpen ? 'open' : 'closed'}
                    label={w.isOpen ? 'Open' : 'Closed'}
                  />
                </div>
                <Button
                  variant={w.isOpen ? 'danger' : 'primary'}
                  size="sm"
                  loading={togglingSem === w.semester}
                  onClick={() =>
                    setConfirmWindowToggle({
                      semester: w.semester,
                      nextIsOpen: !w.isOpen,
                    })
                  }
                >
                  {togglingSem === w.semester ? 'Updating...' : w.isOpen ? 'Close' : 'Open'}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card padding="p-0 overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E8F0] p-5 sm:p-6">
          <div>
            <CardTitle>Registrations per Course</CardTitle>
            <CardDescription>
              {registrations.length > 0
                ? `Showing ${registrations.length} registration record(s)${
                    selectedCourseId ? ' for selected course.' : ' across all courses.'
                  }`
                : 'Enrollment, waitlist, and drop breakdown across offerings.'}
            </CardDescription>
          </div>
          <div className="flex w-full flex-wrap items-end gap-2.5 sm:w-auto">
            <Select
              id="reports-course-filter"
              name="courseId"
              label="Filter by Course"
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="w-full sm:w-64"
            >
              <option value="">All Courses</option>
              {courseSummaries.map((c) => (
                <option key={c.courseId} value={c.courseId}>
                  {c.courseCode} — {c.courseTitle}
                </option>
              ))}
            </Select>
            <Button
              variant="secondary"
              icon={Download}
              loading={exporting}
              onClick={handleExportRegistrations}
            >
              {exporting ? 'Exporting...' : 'Export CSV'}
            </Button>
          </div>
        </div>

        {courseSummaries.length === 0 ? (
          <div className="p-5 sm:p-6">
            <EmptyState
              icon={FileSpreadsheet}
              title="No registration records found"
              description="Try selecting another course filter."
            />
          </div>
        ) : (
          <Table className="rounded-none border-0 shadow-none">
            <TableHead>
              <tr>
                <TableHeaderCell>Course</TableHeaderCell>
                <TableHeaderCell>Title</TableHeaderCell>
                <TableHeaderCell>Seats</TableHeaderCell>
                <TableHeaderCell>Registered</TableHeaderCell>
                <TableHeaderCell>Waitlisted</TableHeaderCell>
                <TableHeaderCell>Dropped</TableHeaderCell>
              </tr>
            </TableHead>
            <TableBody>
              {courseSummaries.map((c) => (
                <TableRow key={c.courseId}>
                  <TableCell className="font-mono font-semibold whitespace-nowrap text-[#12355B]">
                    {c.courseCode}
                  </TableCell>
                  <TableCell className="font-medium">{c.courseTitle}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {c.enrolledCount}/{c.totalSeats}
                  </TableCell>
                  <TableCell className="font-semibold text-[#15803D]">
                    {c.registeredCount}
                  </TableCell>
                  <TableCell className="font-semibold text-[#B45309]">
                    {c.waitlistedCount}
                  </TableCell>
                  <TableCell className="text-[#475569]">{c.droppedCount}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Card padding="p-0 overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E8F0] p-5 sm:p-6">
          <div>
            <CardTitle>Student Search ({studentPagination.total})</CardTitle>
            <CardDescription>Search students by name or roll number.</CardDescription>
          </div>
          <Input
            id="reports-student-search"
            name="studentSearch"
            type="search"
            aria-label="Search students by name or roll number"
            placeholder="Search name or roll number..."
            value={query}
            onChange={(e) => {
              setStudentPage(1);
              setQuery(e.target.value);
            }}
            className="w-full sm:w-72"
          />
        </div>

        {studentsError ? (
          <div className="p-5 sm:p-6">
            <ErrorAlert message={studentsError} onRetry={loadStudents} />
          </div>
        ) : students.length === 0 ? (
          <div className="p-5 sm:p-6">
            <EmptyState
              icon={Users}
              title="No matching students"
              description={query ? `No student name or roll number matched "${query}".` : 'No students found.'}
            />
          </div>
        ) : (
          <>
            <Table className="rounded-none border-0 shadow-none">
              <TableHead>
                <tr>
                  <TableHeaderCell>Roll Number</TableHeaderCell>
                  <TableHeaderCell>Name</TableHeaderCell>
                  <TableHeaderCell>Program</TableHeaderCell>
                  <TableHeaderCell>Sem</TableHeaderCell>
                  <TableHeaderCell>Fee Status</TableHeaderCell>
                </tr>
              </TableHead>
              <TableBody>
                {students.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono font-semibold whitespace-nowrap text-[#12355B]">
                      {s.rollNumber}
                    </TableCell>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell className="text-[#475569]">{s.program || s.department}</TableCell>
                    <TableCell className="text-[#475569]">{s.semester}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      <StatusBadge
                        status={s.feeDefaulter ? 'rejected' : 'paid'}
                        label={s.feeDefaulter ? 'Defaulter' : 'Clear'}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <TablePagination
              page={studentPagination.page}
              totalPages={studentPagination.totalPages}
              total={studentPagination.total}
              label="students"
              onPageChange={setStudentPage}
            />
          </>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(confirmWindowToggle)}
        title={
          confirmWindowToggle?.nextIsOpen
            ? 'Open Registration Window?'
            : 'Close Registration Window?'
        }
        message={
          confirmWindowToggle
            ? confirmWindowToggle.nextIsOpen
              ? `Open course registration for Semester ${confirmWindowToggle.semester}? Eligible students will be able to enroll.`
              : `Are you sure you want to close course registration for Semester ${confirmWindowToggle.semester}? Students will immediately be blocked from registering.`
            : ''
        }
        confirmLabel={confirmWindowToggle?.nextIsOpen ? 'Open Window' : 'Close Window'}
        destructive={!confirmWindowToggle?.nextIsOpen}
        onConfirm={() => {
          const { semester, nextIsOpen } = confirmWindowToggle;
          setConfirmWindowToggle(null);
          applyWindowToggle(semester, nextIsOpen);
        }}
        onCancel={() => setConfirmWindowToggle(null)}
      />
    </div>
  );
}
