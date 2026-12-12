import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Pencil, Plus, Save } from 'lucide-react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/Card.jsx';
import Button from '../../components/Button.jsx';
import Alert from '../../components/Alert.jsx';
import Modal from '../../components/Modal.jsx';
import ProgressBar from '../../components/ProgressBar.jsx';
import { Input } from '../../components/FormFields.jsx';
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

function getSeatMeta(remainingSeats, totalSeats) {
  if (remainingSeats <= 0) {
    return { tone: 'danger', textClass: 'text-[#B91C1C]' };
  }
  const ratio = totalSeats > 0 ? remainingSeats / totalSeats : 0;
  if (remainingSeats <= 2 || ratio <= 0.35) {
    return { tone: 'warning', textClass: 'text-[#B45309]' };
  }
  return { tone: 'success', textClass: 'text-[#15803D]' };
}

const INITIAL_COURSE = {
  code: '',
  title: '',
  creditHours: '3',
  semester: '6',
  department: 'Computing',
  totalSeats: '30',
};

export default function AdminCoursesPage() {
  const { toast } = useToast();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Add Course Modal state
  const [addOpen, setAddOpen] = useState(false);
  const [newCourse, setNewCourse] = useState(INITIAL_COURSE);
  const [addErrors, setAddErrors] = useState({});
  const [addServerError, setAddServerError] = useState('');
  const [adding, setAdding] = useState(false);

  // Edit Seats Modal state
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [editErrors, setEditErrors] = useState({});
  const [editServerError, setEditServerError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadCourses = useCallback(async () => {
    setError('');
    try {
      const data = await api.get('/api/courses?limit=50');
      setCourses(data.courses || []);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  function openAddModal() {
    setNewCourse(INITIAL_COURSE);
    setAddErrors({});
    setAddServerError('');
    setAddOpen(true);
  }

  function validateAddCourse() {
    const errs = {};
    if (!newCourse.code.trim()) errs.code = 'Course code is required.';
    if (!newCourse.title.trim()) errs.title = 'Course title is required.';
    if (!newCourse.department.trim()) errs.department = 'Department is required.';
    const sem = Number(newCourse.semester);
    if (!Number.isInteger(sem) || sem < 1 || sem > 8) {
      errs.semester = 'Semester must be between 1 and 8.';
    }
    const cr = Number(newCourse.creditHours);
    if (!Number.isInteger(cr) || cr < 1 || cr > 6) {
      errs.creditHours = 'Credit hours must be between 1 and 6.';
    }
    const seats = Number(newCourse.totalSeats);
    if (!Number.isInteger(seats) || seats < 1) {
      errs.totalSeats = 'Total seats must be at least 1.';
    }
    setAddErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleAddCourse(e) {
    e.preventDefault();
    setAddServerError('');
    if (!validateAddCourse()) return;

    setAdding(true);
    try {
      const data = await api.post('/api/admin/courses', {
        code: newCourse.code.trim(),
        title: newCourse.title.trim(),
        department: newCourse.department.trim(),
        creditHours: Number(newCourse.creditHours),
        semester: Number(newCourse.semester),
        totalSeats: Number(newCourse.totalSeats),
      });
      toast.success(data.message);
      setAddOpen(false);
      await loadCourses();
    } catch (err) {
      setAddServerError(err.message);
      toast.error(err.message);
    } finally {
      setAdding(false);
    }
  }

  function openEditModal(course) {
    setEditTarget(course);
    setEditForm({
      code: course.code,
      title: course.title,
      department: course.department,
      semester: String(course.semester),
      creditHours: String(course.creditHours),
      totalSeats: String(course.totalSeats),
    });
    setEditErrors({});
    setEditServerError('');
  }

  function validateEditCourse() {
    if (!editTarget) return false;
    const errs = {};
    if (!String(editForm.code || '').trim()) errs.code = 'Course code is required.';
    if (!String(editForm.title || '').trim()) errs.title = 'Course title is required.';
    if (!String(editForm.department || '').trim()) errs.department = 'Department is required.';
    const sem = Number(editForm.semester);
    if (!Number.isInteger(sem) || sem < 1 || sem > 8) {
      errs.semester = 'Semester must be between 1 and 8.';
    }
    const cr = Number(editForm.creditHours);
    if (!Number.isInteger(cr) || cr < 1 || cr > 6) {
      errs.creditHours = 'Credit hours must be between 1 and 6.';
    }
    const seats = Number(editForm.totalSeats);
    if (!Number.isInteger(seats) || seats < 0) {
      errs.totalSeats = 'Total seats must be 0 or greater.';
    } else if (seats < editTarget.enrolledCount) {
      errs.totalSeats = `Cannot reduce seats below currently enrolled count (${editTarget.enrolledCount}).`;
    }
    setEditErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editTarget) return;
    setEditServerError('');
    if (!validateEditCourse()) return;

    setSavingEdit(true);
    try {
      const data = await api.patch(`/api/admin/courses/${editTarget.id}`, {
        code: String(editForm.code).trim(),
        title: String(editForm.title).trim(),
        department: String(editForm.department).trim(),
        creditHours: Number(editForm.creditHours),
        semester: Number(editForm.semester),
        totalSeats: Number(editForm.totalSeats),
      });
      toast.success(data.message);
      setEditTarget(null);
      await loadCourses();
    } catch (err) {
      setEditServerError(err.message);
      toast.error(err.message);
    } finally {
      setSavingEdit(false);
    }
  }

  if (loading) return <TableSkeleton rows={6} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manage Courses"
        description="Inspect seat occupancy across course offerings, add new courses, and adjust seat capacities."
        actions={
          <Button variant="primary" icon={Plus} onClick={openAddModal}>
            Add Course
          </Button>
        }
      />

      <ErrorAlert message={error} onRetry={loadCourses} />

      {courses.length === 0 ? (
        <Card>
          <EmptyState
            icon={BookOpen}
            title="No courses found"
            description="Create your first course offering using the Add Course button above."
            action={
              <Button variant="primary" icon={Plus} onClick={openAddModal}>
                Add Course
              </Button>
            }
          />
        </Card>
      ) : (
        <Table>
          <TableHead>
            <tr>
              <TableHeaderCell>Code</TableHeaderCell>
              <TableHeaderCell>Course Title</TableHeaderCell>
              <TableHeaderCell>Department</TableHeaderCell>
              <TableHeaderCell>Sem / Cr</TableHeaderCell>
              <TableHeaderCell>Seat Utilization</TableHeaderCell>
              <TableHeaderCell>Actions</TableHeaderCell>
            </tr>
          </TableHead>
          <TableBody>
            {courses.map((c) => {
              const meta = getSeatMeta(c.remainingSeats, c.totalSeats);
              return (
                <TableRow key={c.id}>
                  <TableCell className="font-mono font-semibold whitespace-nowrap text-[#12355B]">
                    {c.code}
                  </TableCell>
                  <TableCell className="font-medium">{c.title}</TableCell>
                  <TableCell className="text-[#475569]">{c.department}</TableCell>
                  <TableCell className="whitespace-nowrap text-[#475569]">
                    Sem {c.semester} · {c.creditHours} cr
                  </TableCell>
                  <TableCell className="min-w-48">
                    <div className="space-y-1">
                      <div className={`text-xs font-semibold ${meta.textClass}`}>
                        {c.enrolledCount}/{c.totalSeats} enrolled · {c.remainingSeats} left
                      </div>
                      <ProgressBar
                        value={c.enrolledCount}
                        max={c.totalSeats}
                        tone={meta.tone}
                      />
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={Pencil}
                      onClick={() => openEditModal(c)}
                    >
                      Edit Seats
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <Modal
        open={addOpen}
        title="Add New Course"
        description="Define a new course offering, semester assignment, and seat cap."
        onClose={() => !adding && setAddOpen(false)}
      >
        <form id="add-course-form" onSubmit={handleAddCourse} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="modal-add-code"
              label="Course Code"
              type="text"
              placeholder="CSC499"
              value={newCourse.code}
              onChange={(e) => setNewCourse((p) => ({ ...p, code: e.target.value }))}
              error={addErrors.code}
              required
            />
            <Input
              id="modal-add-dept"
              label="Department"
              type="text"
              placeholder="Computing"
              value={newCourse.department}
              onChange={(e) => setNewCourse((p) => ({ ...p, department: e.target.value }))}
              error={addErrors.department}
              required
            />
          </div>

          <Input
            id="modal-add-title"
            label="Course Title"
            type="text"
            placeholder="Distributed Systems"
            value={newCourse.title}
            onChange={(e) => setNewCourse((p) => ({ ...p, title: e.target.value }))}
            error={addErrors.title}
            required
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              id="modal-add-sem"
              label="Semester"
              type="number"
              min="1"
              max="8"
              value={newCourse.semester}
              onChange={(e) => setNewCourse((p) => ({ ...p, semester: e.target.value }))}
              error={addErrors.semester}
              required
            />
            <Input
              id="modal-add-credits"
              label="Credit Hours"
              type="number"
              min="1"
              max="6"
              value={newCourse.creditHours}
              onChange={(e) => setNewCourse((p) => ({ ...p, creditHours: e.target.value }))}
              error={addErrors.creditHours}
              required
            />
            <Input
              id="modal-add-seats"
              label="Total Seats"
              type="number"
              min="1"
              value={newCourse.totalSeats}
              onChange={(e) => setNewCourse((p) => ({ ...p, totalSeats: e.target.value }))}
              error={addErrors.totalSeats}
              required
            />
          </div>

          {addServerError ? <Alert variant="error" message={addServerError} /> : null}

          <div className="flex justify-end gap-2.5 border-t border-[#E2E8F0] pt-4">
            <Button
              variant="secondary"
              disabled={adding}
              onClick={() => setAddOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" icon={Plus} loading={adding}>
              {adding ? 'Adding...' : 'Add Course'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(editTarget)}
        title={editTarget ? `Edit Seats — ${editTarget.code}` : 'Edit Course'}
        description={
          editTarget
            ? `Currently ${editTarget.enrolledCount} student(s) enrolled. Increasing seats automatically promotes waitlisted students in queue order.`
            : ''
        }
        onClose={() => !savingEdit && setEditTarget(null)}
      >
        <form onSubmit={handleSaveEdit} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="modal-edit-code"
              label="Course Code"
              type="text"
              value={editForm.code || ''}
              onChange={(e) => setEditForm((p) => ({ ...p, code: e.target.value }))}
              error={editErrors.code}
              required
            />
            <Input
              id="modal-edit-dept"
              label="Department"
              type="text"
              value={editForm.department || ''}
              onChange={(e) => setEditForm((p) => ({ ...p, department: e.target.value }))}
              error={editErrors.department}
              required
            />
          </div>

          <Input
            id="modal-edit-title"
            label="Course Title"
            type="text"
            value={editForm.title || ''}
            onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
            error={editErrors.title}
            required
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              id="modal-edit-sem"
              label="Semester"
              type="number"
              min="1"
              max="8"
              value={editForm.semester || ''}
              onChange={(e) => setEditForm((p) => ({ ...p, semester: e.target.value }))}
              error={editErrors.semester}
              required
            />
            <Input
              id="modal-edit-credits"
              label="Credits"
              type="number"
              min="1"
              max="6"
              value={editForm.creditHours || ''}
              onChange={(e) => setEditForm((p) => ({ ...p, creditHours: e.target.value }))}
              error={editErrors.creditHours}
              required
            />
            <Input
              id="modal-edit-seats"
              label="Total Seats"
              type="number"
              min={editTarget?.enrolledCount ?? 0}
              value={editForm.totalSeats ?? ''}
              onChange={(e) => setEditForm((p) => ({ ...p, totalSeats: e.target.value }))}
              helperText={editTarget ? `Minimum ${editTarget.enrolledCount} (enrolled)` : undefined}
              error={editErrors.totalSeats}
              required
            />
          </div>

          {editServerError ? <Alert variant="error" message={editServerError} /> : null}

          <div className="flex justify-end gap-2.5 border-t border-[#E2E8F0] pt-4">
            <Button
              variant="secondary"
              disabled={savingEdit}
              onClick={() => setEditTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" icon={Save} loading={savingEdit}>
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
