import { useCallback, useEffect, useState } from 'react';
import { api, getStoredToken } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { TableSkeleton } from '../../components/Skeleton.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AdminExamsPage() {
  const { toast } = useToast();
  const [exams, setExams] = useState([]);
  const [analytics, setAnalytics] = useState([]);
  const [clashes, setClashes] = useState([]);
  const [edits, setEdits] = useState({});
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [exRes, anRes] = await Promise.all([
        api.get('/api/admin/exams'),
        api.get('/api/admin/results/analytics'),
      ]);
      setExams(exRes.exams || []);
      setAnalytics(anRes.courses || []);
      const initEdits = {};
      for (const e of exRes.exams || []) {
        initEdits[e.id] = { date: e.date, startTime: e.startTime, room: e.room };
      }
      setEdits(initEdits);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handlePublishDatesheet() {
    setClashes([]);
    try {
      const data = await api.patch('/api/admin/datesheet/publish', {});
      toast.success(data.message);
      await loadData();
    } catch (err) {
      if (err.data?.clashes) setClashes(err.data.clashes);
      toast.error(err.message);
    }
  }

  async function handleSaveExam(examId) {
    try {
      const data = await api.patch(`/api/admin/exams/${examId}`, edits[examId]);
      toast.success(data.message);
      setClashes([]);
      await loadData();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handlePublishResults(examId) {
    try {
      const data = await api.patch('/api/admin/results/publish', { examId });
      toast.success(data.message);
      await loadData();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function exportResultsCsv() {
    try {
      const res = await fetch('/api/admin/results/export', {
        headers: { Authorization: `Bearer ${getStoredToken()}` },
      });
      if (!res.ok) throw new Error('Results export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'results-export.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Exported results CSV.');
    } catch (err) {
      toast.error(err.message);
    }
  }

  if (loading) return <TableSkeleton rows={6} />;

  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-white">Date Sheet &amp; Exam Results</h1>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handlePublishDatesheet}
              className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Publish Date Sheet
            </button>
            <button
              type="button"
              onClick={exportResultsCsv}
              className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
            >
              Export Results CSV
            </button>
          </div>
        </div>

        {clashes.length > 0 && (
          <div role="alert" className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200">
            <div className="font-semibold">Clashes detected — resolve before publishing:</div>
            <ul className="mt-2 list-disc space-y-1 pl-4">
              {clashes.map((c, idx) => (
                <li key={idx}>{c.message}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">Exam entries</caption>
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
                return (
                  <tr key={ex.id}>
                    <td className="py-2.5 pr-3 font-mono text-cyan-300">{ex.courseCode}</td>
                    <td className="py-2.5 pr-3 text-slate-100">{ex.title}</td>
                    <td className="py-2.5 pr-3">
                      <div className="flex flex-wrap gap-1.5">
                        <input
                          type="text"
                          aria-label={`Date for ${ex.title}`}
                          value={ed.date ?? ex.date}
                          onChange={(e) =>
                            setEdits((p) => ({ ...p, [ex.id]: { ...p[ex.id], date: e.target.value } }))
                          }
                          className="w-24 rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-white"
                        />
                        <input
                          type="text"
                          aria-label={`Time for ${ex.title}`}
                          value={ed.startTime ?? ex.startTime}
                          onChange={(e) =>
                            setEdits((p) => ({ ...p, [ex.id]: { ...p[ex.id], startTime: e.target.value } }))
                          }
                          className="w-16 rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-white"
                        />
                        <input
                          type="text"
                          aria-label={`Room for ${ex.title}`}
                          value={ed.room ?? ex.room}
                          onChange={(e) =>
                            setEdits((p) => ({ ...p, [ex.id]: { ...p[ex.id], room: e.target.value } }))
                          }
                          className="w-24 rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-white"
                        />
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge
                        variant={ex.isDateSheetPublished ? 'success' : 'warning'}
                        label={ex.isDateSheetPublished ? 'Published' : 'Draft'}
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSaveExam(ex.id)}
                          className="rounded bg-slate-800 px-2 py-1 text-cyan-300 hover:bg-slate-700"
                        >
                          Save
                        </button>
                        {ex.questionCount > 0 && (
                          <button
                            type="button"
                            onClick={() => handlePublishResults(ex.id)}
                            className="rounded bg-emerald-500/20 px-2 py-1 text-emerald-300 hover:bg-emerald-500/30"
                          >
                            Publish Results
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {analytics.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
          <h2 className="text-lg font-medium text-white">Published Exam Analytics</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {analytics.map((a) => (
              <div key={a.courseId} className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-xs">
                <div className="font-mono text-cyan-300">{a.courseCode}</div>
                <div className="font-medium text-white">{a.courseTitle}</div>
                <div className="mt-2 text-slate-300">
                  Avg: {a.averageMarks} · High: {a.highestMarks} · Low: {a.lowestMarks} ({a.resultCount} results)
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
