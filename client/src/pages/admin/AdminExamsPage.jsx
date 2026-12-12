import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, Plus, Save, Trash2 } from 'lucide-react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/Card.jsx';
import Button from '../../components/Button.jsx';
import Alert from '../../components/Alert.jsx';
import Modal from '../../components/Modal.jsx';
import { Input, Select } from '../../components/FormFields.jsx';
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
import StatusBadge from '../../components/StatusBadge.jsx';

const inlineInputClass =
  'min-h-9 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs text-[#0F172A] focus:border-[#12355B]';

function timeToMinutes(hhmm) {
  const [h, m] = String(hhmm || '00:00')
    .split(':')
    .map((n) => Number.parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

function computeRowClashes(exams) {
  const map = new Map();
  const dateSheetExams = exams.filter((e) => !e.opensAt);

  for (let i = 0; i < dateSheetExams.length; i += 1) {
    const a = dateSheetExams[i];
    const aStart = timeToMinutes(a.startTime);
    const aEnd = aStart + (Number(a.durationMinutes) || 120);

    for (let j = i + 1; j < dateSheetExams.length; j += 1) {
      const b = dateSheetExams[j];
      if (a.date !== b.date) continue;

      const bStart = timeToMinutes(b.startTime);
      const bEnd = bStart + (Number(b.durationMinutes) || 120);
      const overlaps = aStart < bEnd && bStart < aEnd;
      if (!overlaps) continue;

      const reasonsForA = [];
      const reasonsForB = [];

      if (String(a.room).trim().toLowerCase() === String(b.room).trim().toLowerCase()) {
        reasonsForA.push(`Room clash with ${b.courseCode} in ${a.room} (${b.startTime})`);
        reasonsForB.push(`Room clash with ${a.courseCode} in ${b.room} (${a.startTime})`);
      }

      if (a.semester && b.semester && a.semester === b.semester) {
        reasonsForA.push(`Same-semester overlap with ${b.courseCode} (${b.startTime})`);
        reasonsForB.push(`Same-semester overlap with ${a.courseCode} (${a.startTime})`);
      }

      if (reasonsForA.length > 0) {
        map.set(a.id, [...(map.get(a.id) || []), ...reasonsForA]);
      }
      if (reasonsForB.length > 0) {
        map.set(b.id, [...(map.get(b.id) || []), ...reasonsForB]);
      }
    }
  }
  return map;
}

export default function AdminExamsPage() {
  const { toast } = useToast();
  const [exams, setExams] = useState([]);
  const [courses, setCourses] = useState([]);
  const [clashes, setClashes] = useState([]);
  const [clashError, setClashError] = useState('');
  const [edits, setEdits] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Create Entry Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createErrors, setCreateErrors] = useState({});
  const [createServerError, setCreateServerError] = useState('');
  const [newExam, setNewExam] = useState({
    courseId: '',
    title: '',
    type: 'final',
    date: '2027-05-16',
    startTime: '09:00',
    durationMinutes: '120',
    room: 'LH-1',
    totalMarks: '100',
  });

  const loadData = useCallback(async () => {
    setLoadError('');
    try {
      const [exRes, cRes] = await Promise.all([
        api.get('/api/admin/exams'),
        api.get('/api/courses?limit=50'),
      ]);
      const loadedExams = exRes.exams || [];
      const loadedCourses = cRes.courses || [];
      setExams(loadedExams);
      setCourses(loadedCourses);
      setNewExam((prev) => ({
        ...prev,
        courseId: prev.courseId || (loadedCourses[0] ? String(loadedCourses[0].id) : ''),
      }));
      const initEdits = {};
      for (const e of loadedExams) {
        initEdits[e.id] = { date: e.date, startTime: e.startTime, room: e.room };
      }
      setEdits(initEdits);
    } catch (err) {
      setLoadError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openCreateModal() {
    setCreateErrors({});
    setCreateServerError('');
    setNewExam((prev) => ({
      ...prev,
      title: '',
      courseId: prev.courseId || (courses[0] ? String(courses[0].id) : ''),
    }));
    setCreateOpen(true);
  }

  function validateCreateExam() {
    const errs = {};
    if (!newExam.courseId) errs.courseId = 'Please select a course.';
    if (!newExam.title.trim()) errs.title = 'Exam title is required.';
    if (!newExam.date.trim()) errs.date = 'Exam date is required.';
    if (!/^\d{2}:\d{2}$/.test(newExam.startTime.trim())) {
      errs.startTime = 'Use HH:MM 24-hour format (e.g. 09:00).';
    }
    if (!newExam.room.trim()) errs.room = 'Room is required.';
    setCreateErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleCreateExam(e) {
    e.preventDefault();
    setCreateServerError('');
    setClashes([]);
    setClashError('');
    if (!validateCreateExam()) return;

    setCreating(true);
    try {
      const data = await api.post('/api/admin/exams', {
        courseId: Number(newExam.courseId),
        title: newExam.title.trim(),
        type: newExam.type,
        date: newExam.date,
        startTime: newExam.startTime.trim(),
        durationMinutes: Number(newExam.durationMinutes),
        room: newExam.room.trim(),
        totalMarks: Number(newExam.totalMarks),
      });
      toast.success(data.message);
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      setCreateServerError(err.message);
      if (err.data?.clashes) setClashes(err.data.clashes);
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveExam(examId) {
    setClashes([]);
    setClashError('');
    setSavingId(examId);
    try {
      const data = await api.patch(`/api/admin/exams/${examId}`, edits[examId]);
      toast.success(data.message);
      await loadData();
    } catch (err) {
      setClashError(err.message);
      if (err.data?.clashes) setClashes(err.data.clashes);
      toast.error(err.message);
    } finally {
      setSavingId(null);
    }
  }

  async function confirmDeleteExam() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setDeletingId(target.id);
    try {
      const data = await api.delete(`/api/admin/exams/${target.id}`);
      toast.success(data.message);
      await loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeletingId(null);
    }
  }

  async function confirmPublishDatesheet() {
    setConfirmPublish(false);
    setClashes([]);
    setClashError('');
    setPublishing(true);
    try {
      const data = await api.patch('/api/admin/datesheet/publish', {});
      toast.success(data.message);
      await loadData();
    } catch (err) {
      setClashError(err.message);
      if (err.data?.clashes) setClashes(err.data.clashes);
      toast.error(err.message);
    } finally {
      setPublishing(false);
    }
  }

  if (loading) return <TableSkeleton rows={6} />;

  const rowClashMap = computeRowClashes(exams);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manage Exams & Date Sheet"
        description="Schedule examinations, resolve room or timetable clashes, and publish the official date sheet."
        actions={
          <div className="flex flex-wrap gap-2.5">
            <Button variant="secondary" icon={Plus} onClick={openCreateModal}>
              Create Entry
            </Button>
            <Button
              variant="primary"
              icon={CheckCircle2}
              loading={publishing}
              onClick={() => setConfirmPublish(true)}
            >
              {publishing ? 'Publishing...' : 'Publish Date Sheet'}
            </Button>
          </div>
        }
      />

      <ErrorAlert message={loadError} onRetry={loadData} />

      {(clashError || clashes.length > 0) && (
        <Alert
          variant="error"
          title={clashError || 'Cannot publish date sheet: exam clashes detected'}
        >
          {clashes.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs">
              {clashes.map((c, idx) => (
                <li key={idx}>{c.message}</li>
              ))}
            </ul>
          )}
        </Alert>
      )}

      {exams.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarClock}
            title="No exam entries found"
            description="Create your first exam entry using the Create Entry button above."
            action={
              <Button variant="primary" icon={Plus} onClick={openCreateModal}>
                Create Entry
              </Button>
            }
          />
        </Card>
      ) : (
        <Table>
          <TableHead>
            <tr>
              <TableHeaderCell>Course &amp; Title</TableHeaderCell>
              <TableHeaderCell>Date</TableHeaderCell>
              <TableHeaderCell>Time</TableHeaderCell>
              <TableHeaderCell>Room</TableHeaderCell>
              <TableHeaderCell>Status &amp; Clashes</TableHeaderCell>
              <TableHeaderCell>Actions</TableHeaderCell>
            </tr>
          </TableHead>
          <TableBody>
            {exams.map((ex) => {
              const ed = edits[ex.id] || {};
              const isBusy = savingId === ex.id || deletingId === ex.id;
              const clashReasons = rowClashMap.get(ex.id) || [];
              return (
                <TableRow key={ex.id}>
                  <TableCell>
                    <div className="font-mono text-xs font-bold text-[#12355B]">
                      {ex.courseCode} {ex.semester ? `· Sem ${ex.semester}` : ''}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 font-medium text-[#0F172A]">
                      <span>{ex.title}</span>
                      {Boolean(ex.isRevised) && <StatusBadge status="revised" label="Revised" />}
                    </div>
                  </TableCell>
                  <TableCell>
                    <input
                      id={`exam-date-${ex.id}`}
                      name={`exam-date-${ex.id}`}
                      type="text"
                      aria-label={`Date for ${ex.title}`}
                      value={ed.date ?? ex.date}
                      onChange={(e) =>
                        setEdits((p) => ({ ...p, [ex.id]: { ...p[ex.id], date: e.target.value } }))
                      }
                      className={`${inlineInputClass} w-28`}
                    />
                  </TableCell>
                  <TableCell>
                    <input
                      id={`exam-time-${ex.id}`}
                      name={`exam-time-${ex.id}`}
                      type="text"
                      aria-label={`Time for ${ex.title}`}
                      value={ed.startTime ?? ex.startTime}
                      onChange={(e) =>
                        setEdits((p) => ({
                          ...p,
                          [ex.id]: { ...p[ex.id], startTime: e.target.value },
                        }))
                      }
                      className={`${inlineInputClass} w-16`}
                    />
                  </TableCell>
                  <TableCell>
                    <input
                      id={`exam-room-${ex.id}`}
                      name={`exam-room-${ex.id}`}
                      type="text"
                      aria-label={`Room for ${ex.title}`}
                      value={ed.room ?? ex.room}
                      onChange={(e) =>
                        setEdits((p) => ({ ...p, [ex.id]: { ...p[ex.id], room: e.target.value } }))
                      }
                      className={`${inlineInputClass} w-24`}
                    />
                  </TableCell>
                  <TableCell className="min-w-48">
                    <div className="flex flex-col items-start gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge
                          status={ex.isDateSheetPublished ? 'published' : 'draft'}
                          label={ex.isDateSheetPublished ? 'Published' : 'Draft'}
                        />
                        {clashReasons.length > 0 && (
                          <StatusBadge status="clash" label="Clash" />
                        )}
                      </div>
                      {clashReasons.length > 0 && (
                        <p className="text-xs leading-snug font-medium text-[#B91C1C]">
                          {clashReasons.join('; ')}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="flex gap-1.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={Save}
                        disabled={isBusy}
                        loading={savingId === ex.id}
                        onClick={() => handleSaveExam(ex.id)}
                      >
                        {savingId === ex.id ? 'Saving...' : 'Save'}
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        icon={Trash2}
                        disabled={isBusy}
                        loading={deletingId === ex.id}
                        onClick={() => setDeleteTarget(ex)}
                      >
                        {deletingId === ex.id ? 'Deleting...' : 'Delete'}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <Modal
        open={createOpen}
        title="Create Exam Entry"
        description="Schedule a new examination date, room, and time. Server checks for clashes automatically."
        onClose={() => !creating && setCreateOpen(false)}
      >
        <form onSubmit={handleCreateExam} noValidate className="space-y-4">
          <Select
            id="modal-exam-course"
            label="Course"
            value={newExam.courseId}
            onChange={(e) => setNewExam((p) => ({ ...p, courseId: e.target.value }))}
            error={createErrors.courseId}
            required
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </Select>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="modal-exam-title"
              label="Exam Title"
              type="text"
              placeholder="Final Examination"
              value={newExam.title}
              onChange={(e) => setNewExam((p) => ({ ...p, title: e.target.value }))}
              error={createErrors.title}
              required
            />
            <Select
              id="modal-exam-type"
              label="Type"
              value={newExam.type}
              onChange={(e) => setNewExam((p) => ({ ...p, type: e.target.value }))}
            >
              <option value="midterm">Midterm</option>
              <option value="final">Final</option>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              id="modal-exam-date"
              label="Date"
              type="date"
              value={newExam.date}
              onChange={(e) => setNewExam((p) => ({ ...p, date: e.target.value }))}
              error={createErrors.date}
              required
            />
            <Input
              id="modal-exam-time"
              label="Start Time"
              type="text"
              placeholder="09:00"
              value={newExam.startTime}
              onChange={(e) => setNewExam((p) => ({ ...p, startTime: e.target.value }))}
              error={createErrors.startTime}
              required
            />
            <Input
              id="modal-exam-room"
              label="Room"
              type="text"
              placeholder="LH-1"
              value={newExam.room}
              onChange={(e) => setNewExam((p) => ({ ...p, room: e.target.value }))}
              error={createErrors.room}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="modal-exam-duration"
              label="Duration (minutes)"
              type="number"
              min="15"
              value={newExam.durationMinutes}
              onChange={(e) => setNewExam((p) => ({ ...p, durationMinutes: e.target.value }))}
              required
            />
            <Input
              id="modal-exam-marks"
              label="Total Marks"
              type="number"
              min="1"
              value={newExam.totalMarks}
              onChange={(e) => setNewExam((p) => ({ ...p, totalMarks: e.target.value }))}
              required
            />
          </div>

          {createServerError ? <Alert variant="error" message={createServerError} /> : null}

          <div className="flex justify-end gap-2.5 border-t border-[#E2E8F0] pt-4">
            <Button
              variant="secondary"
              disabled={creating}
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" icon={Plus} loading={creating}>
              {creating ? 'Creating...' : 'Create Exam'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Exam Entry?"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.title}" (${deleteTarget.courseCode})? If the date sheet is already published, registered students will receive a cancellation notification.`
            : ''
        }
        confirmLabel="Delete Exam"
        destructive
        onConfirm={confirmDeleteExam}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={confirmPublish}
        title="Publish Date Sheet?"
        message="This will validate all exam entries for room and student clashes and make the date sheet visible to all registered students."
        confirmLabel="Publish Date Sheet"
        destructive={false}
        onConfirm={confirmPublishDatesheet}
        onCancel={() => setConfirmPublish(false)}
      />
    </div>
  );
}
