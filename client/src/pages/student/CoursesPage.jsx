import { useCallback, useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/Card.jsx';
import Button from '../../components/Button.jsx';
import Alert from '../../components/Alert.jsx';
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
import { formatDateTime, formatTime } from '../../utils/formatDate.js';

function getSeatAppearance(remainingSeats, totalSeats) {
  if (remainingSeats <= 0) {
    return { tone: 'danger', textClass: 'text-[#B91C1C]' };
  }
  const ratio = totalSeats > 0 ? remainingSeats / totalSeats : 0;
  if (remainingSeats <= 2 || ratio <= 0.35) {
    return { tone: 'warning', textClass: 'text-[#B45309]' };
  }
  return { tone: 'success', textClass: 'text-[#15803D]' };
}

export default function CoursesPage() {
  const { toast } = useToast();
  const [courses, setCourses] = useState([]);
  const [myRegs, setMyRegs] = useState([]);
  const [totalCredits, setTotalCredits] = useState(0);
  const [slot, setSlot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyCourseId, setBusyCourseId] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [waitlistPrompt, setWaitlistPrompt] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');

  const loadCourses = useCallback(async () => {
    setLoadError('');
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
      setLoadError(err.message);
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
    setActionError('');
    try {
      const data = await api.post('/api/registrations', { courseId, joinWaitlist });
      toast.success(data.message);
      await loadCourses();
    } catch (err) {
      if (err.data?.waitlistOffered) {
        setWaitlistPrompt({ courseId, message: err.message });
      } else {
        setActionError(err.message);
        toast.error(err.message);
      }
    } finally {
      setBusyCourseId(null);
    }
  }

  async function confirmWaitlist() {
    if (!waitlistPrompt) return;
    const { courseId } = waitlistPrompt;
    setWaitlistPrompt(null);
    await handleRegister(courseId, true);
  }

  async function confirmDrop() {
    if (!dropTarget) return;
    const { regId, courseId } = dropTarget;
    setDropTarget(null);
    setBusyCourseId(courseId);
    setActionError('');
    try {
      const data = await api.delete(`/api/registrations/${regId}`);
      toast.success(data.message);
      await loadCourses();
    } catch (err) {
      setActionError(err.message);
      toast.error(err.message);
    } finally {
      setBusyCourseId(null);
    }
  }

  if (loading) {
    return <TableSkeleton rows={6} />;
  }

  const regByCourse = new Map(myRegs.map((r) => [r.course, r]));
  const registeredCount = myRegs.filter((r) => r.status === 'registered').length;
  const waitlistedCount = myRegs.filter((r) => r.status === 'waitlisted').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Courses & Registration"
        description={
          slot
            ? `Assigned registration slot: ${formatDateTime(slot.slotStart)} – ${formatTime(slot.slotEnd)}`
            : 'Browse courses offered for your semester and manage registration or waitlist requests.'
        }
      />

      <div className="sticky top-16 z-20 rounded-xl border border-[#E2E8F0] bg-white px-5 py-3.5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#475569]">
            <span>
              <strong className="text-sm font-bold text-[#0F172A]">{registeredCount}</strong> registered
            </span>
            {waitlistedCount > 0 && (
              <span>
                · <strong className="text-sm font-bold text-[#B45309]">{waitlistedCount}</strong> waitlisted
              </span>
            )}
            <span>
              · <strong className="text-sm font-bold text-[#12355B]">{totalCredits}</strong> / 18 credit hours
            </span>
          </div>

          <div className="w-full sm:w-64">
            <ProgressBar
              value={totalCredits}
              max={18}
              label="Credit Load"
              hint={`${totalCredits} / 18 cr`}
              tone={totalCredits >= 18 ? 'warning' : 'navy'}
            />
          </div>
        </div>
      </div>

      <ErrorAlert message={loadError} onRetry={loadCourses} />
      {actionError ? <Alert variant="error" title="Registration Action Failed" message={actionError} /> : null}

      {courses.length === 0 ? (
        <Card>
          <EmptyState
            icon={BookOpen}
            title="No courses available for your semester"
            description="Courses offered for your current semester will appear here once opened by the registrar."
          />
        </Card>
      ) : (
        <Table>
          <TableHead>
            <tr>
              <TableHeaderCell>Code</TableHeaderCell>
              <TableHeaderCell>Course Title</TableHeaderCell>
              <TableHeaderCell>Credits</TableHeaderCell>
              <TableHeaderCell>Seat Capacity</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
              <TableHeaderCell>Action</TableHeaderCell>
            </tr>
          </TableHead>
          <TableBody>
            {courses.map((course) => {
              const reg = regByCourse.get(course.id);
              const isBusy = busyCourseId === course.id;
              const seatMeta = getSeatAppearance(course.remainingSeats, course.totalSeats);
              return (
                <TableRow key={course.id}>
                  <TableCell className="font-mono font-semibold whitespace-nowrap text-[#12355B]">
                    {course.code}
                  </TableCell>
                  <TableCell className="font-medium">{course.title}</TableCell>
                  <TableCell className="whitespace-nowrap text-[#475569]">
                    {course.creditHours} cr
                  </TableCell>
                  <TableCell className="min-w-44">
                    <div className="space-y-1">
                      <div className={`text-xs font-semibold ${seatMeta.textClass}`}>
                        {course.remainingSeats} of {course.totalSeats} seats left
                      </div>
                      <ProgressBar
                        value={course.enrolledCount}
                        max={course.totalSeats}
                        tone={seatMeta.tone}
                      />
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {reg && reg.status !== 'dropped' ? (
                      <StatusBadge status={reg.status} label={reg.status} />
                    ) : (
                      <StatusBadge status="neutral" dot={false} label="Not Enrolled" />
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {reg && reg.status !== 'dropped' ? (
                      <Button
                        variant="danger"
                        size="sm"
                        loading={isBusy}
                        disabled={busyCourseId !== null}
                        onClick={() =>
                          setDropTarget({
                            regId: reg.id,
                            courseId: course.id,
                            code: course.code,
                            title: course.title,
                            status: reg.status,
                          })
                        }
                      >
                        {isBusy ? 'Dropping...' : 'Drop'}
                      </Button>
                    ) : (
                      <Button
                        variant={course.remainingSeats > 0 ? 'primary' : 'secondary'}
                        size="sm"
                        loading={isBusy}
                        disabled={busyCourseId !== null}
                        onClick={() => handleRegister(course.id)}
                      >
                        {isBusy
                          ? 'Submitting...'
                          : course.remainingSeats > 0
                            ? 'Register'
                            : 'Join Waitlist'}
                      </Button>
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
            ? `Are you sure you want to drop ${dropTarget.code} (${dropTarget.title})? If waitlisted students are queued, your seat will automatically be given to the next student.`
            : ''
        }
        confirmLabel="Drop Course"
        destructive
        onConfirm={confirmDrop}
        onCancel={() => setDropTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(waitlistPrompt)}
        title="Course Full — Join Waitlist?"
        message={waitlistPrompt ? `${waitlistPrompt.message} Would you like to join the waitlist?` : ''}
        confirmLabel="Join Waitlist"
        destructive={false}
        onConfirm={confirmWaitlist}
        onCancel={() => setWaitlistPrompt(null)}
      />
    </div>
  );
}
