import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorAlert from '../../components/ErrorAlert.jsx';
import { TableSkeleton } from '../../components/Skeleton.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AdminExamsPage() {
  const { toast } = useToast();
  const [exams, setExams] = useState([]);
  const [courses, setCourses] = useState([]);
  const [clashes, setClashes] = useState([]);
  const [clashError, setClashError] = useState('');
  const [edits, setEdits] = useState({});
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [newExam, setNewExam] = useState({
    courseId: '',
    title: '',
    type: 'final',
    date: '2027-05-16',
    startTime: '09:00',
    durationMinutes: 120,
    room: 'LH-1',
    totalMarks: 100,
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

  async function handleCreateExam(e) {
    e.preventDefault();
    setClashes([]);
    setClashError('');
    setCreating(true);
    try {
      const data = await api.post('/api/admin/exams', {
        ...newExam,
        courseId: Number(newExam.courseId),
        durationMinutes: Number(newExam.durationMinutes),
        totalMarks: Number(newExam.totalMarks),
      });
      toast.success(data.message);
      setNewExam((p) => ({ ...p, title: '' }));
      await loadData();
    } catch (err) {
      setClashError(err.message);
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

  return (
    <section className="space-y-6">
      <ErrorAlert message={loadError} onRetry={loadData} />

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-white">Manage Exams &amp; Date Sheet</h1>
            <p className="mt-1 text-sm text-slate-400">
              Create, edit, or delete exam entries. Room and student timetable clashes block publishing.
            </p>
          </div>
          <button
            type="button"
            disabled={publishing}
            onClick={() => setConfirmPublish(true)}
            className="min-h-10 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {publishing ? 'Publishing...' : 'Publish Date Sheet'}
          </button>
        </div>

        {(clashError || clashes.length > 0) && (
          <div role="alert" className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200">
            <div className="font-semibold">{clashError || 'Clash detected:'}</div>
            {clashes.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-4">
                {clashes.map((c, idx) => (
                  <li key={idx}>{c.message}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <form onSubmit={handleCreateExam} className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select
            id="new-exam-course"
            name="courseId"
            aria-label="Course for new exam"
            value={newExam.courseId}
            onChange={(e) => setNewExam((p) => ({ ...p, courseId: e.target.value }))}
            className="min-h-10 min-w-0 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            required
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>

          <input
            id="new-exam-title"
            name="title"
            type="text"
            aria-label="Exam title"
            placeholder="Exam title"
            value={newExam.title}
            onChange={(e) => setNewExam((p) => ({ ...p, title: e.target.value }))}
            className="min-h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            required
          />

          <div className="flex gap-2">
            <input
              id="new-exam-date"
              name="date"
              type="date"
              aria-label="Exam date"
              value={newExam.date}
              onChange={(e) => setNewExam((p) => ({ ...p, date: e.target.value }))}
              className="min-h-10 w-3/5 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white"
              required
            />
            <input
              id="new-exam-time"
              name="startTime"
              type="text"
              aria-label="Start time"
              placeholder="09:00"
              value={newExam.startTime}
              onChange={(e) => setNewExam((p) => ({ ...p, startTime: e.target.value }))}
              className="min-h-10 w-2/5 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white"
              required
            />
          </div>

          <div className="flex gap-2">
            <input
              id="new-exam-room"
              name="room"
              type="text"
              aria-label="Room"
              placeholder="Room"
              value={newExam.room}
              onChange={(e) => setNewExam((p) => ({ ...p, room: e.target.value }))}
              className="min-h-10 w-1/2 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white"
              required
            />
            <button
              type="submit"
              disabled={creating}
              className="min-h-10 w-1/2 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {creating ? 'Adding...' : 'Add Entry'}
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        {exams.length === 0 ? (
          <EmptyState title="No exam entries found" description="Create an exam entry above to get started." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-xs">
              <caption className="sr-only">Scheduled exam entries</caption>
              <thead className="border-b border-slate-800 uppercase text-slate-400">
                <tr>
                  <th scope="col" className="py-2 pr-3">Course</th>
                  <th scope="col" className="py-2 pr-3">Title</th>
                  <th scope="col" className="py-2 pr-3">Date / Time / Room</th>
                  <th scope="col" className="py-2 pr-3">Status</th>
                  <th scope="col" className="py-2 pr-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {exams.map((ex) => {
                  const ed = edits[ex.id] || {};
                  const isBusy = savingId === ex.id || deletingId === ex.id;
                  return (
                    <tr key={ex.id}>
                      <td className="py-2.5 pr-3 font-mono whitespace-nowrap text-cyan-300">{ex.courseCode}</td>
                      <td className="py-2.5 pr-3 text-slate-100">
                        {ex.title}
                        {Boolean(ex.isRevised) && (
                          <span className="ml-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                            Revised
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex gap-1.5">
                          <input
                            id={`exam-date-${ex.id}`}
                            name={`exam-date-${ex.id}`}
                            type="text"
                            aria-label={`Date for ${ex.title}`}
                            value={ed.date ?? ex.date}
                            onChange={(e) =>
                              setEdits((p) => ({ ...p, [ex.id]: { ...p[ex.id], date: e.target.value } }))
                            }
                            className="min-h-9 w-24 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white"
                          />
                          <input
                            id={`exam-time-${ex.id}`}
                            name={`exam-time-${ex.id}`}
                            type="text"
                            aria-label={`Time for ${ex.title}`}
                            value={ed.startTime ?? ex.startTime}
                            onChange={(e) =>
                              setEdits((p) => ({ ...p, [ex.id]: { ...p[ex.id], startTime: e.target.value } }))
                            }
                            className="min-h-9 w-16 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white"
                          />
                          <input
                            id={`exam-room-${ex.id}`}
                            name={`exam-room-${ex.id}`}
                            type="text"
                            aria-label={`Room for ${ex.title}`}
                            value={ed.room ?? ex.room}
                            onChange={(e) =>
                              setEdits((p) => ({ ...p, [ex.id]: { ...p[ex.id], room: e.target.value } }))
                            }
                            className="min-h-9 w-24 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white"
                          />
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <StatusBadge
                          variant={ex.isDateSheetPublished ? 'success' : 'warning'}
                          label={ex.isDateSheetPublished ? 'Published' : 'Draft'}
                        />
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSaveExam(ex.id)}
                            className="min-h-9 rounded-lg bg-slate-800 px-3 py-1.5 text-cyan-300 hover:bg-slate-700 disabled:opacity-50"
                          >
                            {savingId === ex.id ? 'Saving...' : 'Save'}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setDeleteTarget(ex)}
                            className="min-h-9 rounded-lg bg-rose-500/20 px-3 py-1.5 text-rose-300 hover:bg-rose-500/30 disabled:opacity-50"
                          >
                            {deletingId === ex.id ? 'Deleting...' : 'Delete'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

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
    </section>
  );
}
