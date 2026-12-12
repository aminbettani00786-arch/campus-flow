import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/api.js';
import { downloadAuthenticatedCsv } from '../../api/downloadCsv.js';
import { useToast } from '../../context/ToastContext.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorAlert from '../../components/ErrorAlert.jsx';
import { TableSkeleton } from '../../components/Skeleton.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AdminResultsPage() {
  const { toast } = useToast();
  const [exams, setExams] = useState([]);
  const [analytics, setAnalytics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [publishingId, setPublishingId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [publishTarget, setPublishTarget] = useState(null);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setError('');
    try {
      const [exRes, anRes] = await Promise.all([
        api.get('/api/admin/exams'),
        api.get('/api/admin/results/analytics'),
      ]);
      setExams(exRes.exams || []);
      setAnalytics(anRes.courses || []);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function confirmPublish() {
    if (!publishTarget) return;
    const target = publishTarget;
    setPublishTarget(null);
    setPublishingId(target.id);
    try {
      const data = await api.patch('/api/admin/results/publish', { examId: target.id });
      toast.success(data.message);
      await loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPublishingId(null);
    }
  }

  async function handleExportCsv() {
    setExporting(true);
    try {
      await downloadAuthenticatedCsv('/api/admin/results/export', 'results-export.csv');
      toast.success('Results CSV exported.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExporting(false);
    }
  }

  if (loading) return <TableSkeleton rows={6} />;

  return (
    <section className="space-y-6">
      <ErrorAlert message={error} onRetry={loadData} />

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-white">Publish Results</h1>
            <p className="mt-1 text-sm text-slate-400">
              Publish graded exam attempts, inspect per-course statistics, and export CSV reports.
            </p>
          </div>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportCsv}
            className="min-h-10 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {exporting ? 'Exporting...' : 'Export Results CSV'}
          </button>
        </div>

        {exams.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="No exams available" description="Create an exam entry first before publishing results." />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[660px] text-left text-sm">
              <caption className="sr-only">Exams available for result publication</caption>
              <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <tr>
                  <th scope="col" className="py-2 pr-4">Course</th>
                  <th scope="col" className="py-2 pr-4">Exam Title</th>
                  <th scope="col" className="py-2 pr-4">Type</th>
                  <th scope="col" className="py-2 pr-4">Questions</th>
                  <th scope="col" className="py-2 pr-4">Status</th>
                  <th scope="col" className="py-2 pr-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {exams.map((ex) => (
                  <tr key={ex.id}>
                    <td className="py-2.5 pr-4 font-mono whitespace-nowrap text-cyan-300">{ex.courseCode}</td>
                    <td className="py-2.5 pr-4 text-white">{ex.title}</td>
                    <td className="py-2.5 pr-4 uppercase text-xs text-slate-300">{ex.type}</td>
                    <td className="py-2.5 pr-4 text-slate-300">{ex.questionCount}</td>
                    <td className="py-2.5 pr-4 whitespace-nowrap">
                      <StatusBadge
                        variant={ex.isResultPublished ? 'success' : 'warning'}
                        label={ex.isResultPublished ? 'Published' : 'Unpublished'}
                      />
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={publishingId === ex.id}
                        onClick={() => setPublishTarget(ex)}
                        className="min-h-9 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {publishingId === ex.id
                          ? 'Publishing...'
                          : ex.isResultPublished
                            ? 'Re-Publish'
                            : 'Publish Results'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        <h2 className="text-lg font-medium text-white">Per-Course Published Analytics</h2>
        {analytics.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="No exam results published yet"
              description="Publish an exam above to see per-course average, highest, and lowest marks."
            />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <caption className="sr-only">Per-course published exam statistics</caption>
              <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <tr>
                  <th scope="col" className="py-2 pr-4">Course</th>
                  <th scope="col" className="py-2 pr-4">Title</th>
                  <th scope="col" className="py-2 pr-4">Results</th>
                  <th scope="col" className="py-2 pr-4">Average</th>
                  <th scope="col" className="py-2 pr-4">Highest</th>
                  <th scope="col" className="py-2 pr-4">Lowest</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {analytics.map((a) => (
                  <tr key={a.courseId}>
                    <td className="py-2.5 pr-4 font-mono whitespace-nowrap text-cyan-300">{a.courseCode}</td>
                    <td className="py-2.5 pr-4 text-white">{a.courseTitle}</td>
                    <td className="py-2.5 pr-4 text-slate-300">{a.resultCount}</td>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-cyan-200">
                      {a.averageMarks} ({a.averagePercentage}%)
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-emerald-300">
                      {a.highestMarks} ({a.highestPercentage}%)
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-amber-300">
                      {a.lowestMarks} ({a.lowestPercentage}%)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(publishTarget)}
        title="Publish Exam Results?"
        message={
          publishTarget
            ? `Publish graded attempts for "${publishTarget.title}" (${publishTarget.courseCode})? Published grades will immediately become visible to students and affect their CGPA.`
            : ''
        }
        confirmLabel="Publish Results"
        destructive={false}
        onConfirm={confirmPublish}
        onCancel={() => setPublishTarget(null)}
      />
    </section>
  );
}
