import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorAlert from '../../components/ErrorAlert.jsx';
import { TableSkeleton } from '../../components/Skeleton.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AdminChallansPage() {
  const { toast } = useToast();
  const [challans, setChallans] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [error, setError] = useState('');

  const loadChallans = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '10' });
      if (statusFilter) qs.set('status', statusFilter);
      const data = await api.get(`/api/fees?${qs.toString()}`);
      setChallans(data.challans || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    loadChallans();
  }, [loadChallans]);

  async function confirmReject() {
    if (!rejectTarget) return;
    const target = rejectTarget;
    setRejectTarget(null);
    setRejectingId(target.id);
    try {
      const data = await api.patch(`/api/fees/${target.id}/reject`);
      toast.success(data.message);
      await loadChallans();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRejectingId(null);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-white">Challan Management ({pagination.total})</h1>
        <div className="flex items-center gap-2">
          <label htmlFor="challan-status-filter" className="text-xs text-slate-400">
            Status:
          </label>
          <select
            id="challan-status-filter"
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="min-h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
          >
            <option value="">All</option>
            <option value="generated">Generated (Unpaid)</option>
            <option value="paid">Paid</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      <ErrorAlert message={error} onRetry={loadChallans} />

      {loading ? (
        <TableSkeleton rows={6} />
      ) : challans.length === 0 ? (
        <EmptyState
          title="No challans match this filter"
          description="Try switching the status filter above to view all challans."
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <caption className="sr-only">Student fee challans</caption>
              <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <tr>
                  <th scope="col" className="py-2 pr-4">Challan #</th>
                  <th scope="col" className="py-2 pr-4">Student</th>
                  <th scope="col" className="py-2 pr-4">Amount</th>
                  <th scope="col" className="py-2 pr-4">Due Date</th>
                  <th scope="col" className="py-2 pr-4">Status</th>
                  <th scope="col" className="py-2 pr-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {challans.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-4 font-mono whitespace-nowrap text-cyan-300">{c.challanNumber}</td>
                    <td className="py-2.5 pr-4 text-white">
                      {c.studentName} <span className="text-xs text-slate-400">({c.rollNumber})</span>
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-slate-200">
                      PKR {Number(c.amount).toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-slate-300">{c.dueDate}</td>
                    <td className="py-2.5 pr-4 whitespace-nowrap">
                      <StatusBadge
                        variant={
                          c.status === 'paid' ? 'success' : c.status === 'rejected' ? 'danger' : 'warning'
                        }
                        label={c.status}
                      />
                    </td>
                    <td className="py-2.5 pr-4 whitespace-nowrap">
                      {c.status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={rejectingId === c.id}
                          onClick={() => setRejectTarget(c)}
                          className="min-h-9 rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/30 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {rejectingId === c.id ? 'Rejecting...' : 'Reject'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-slate-400">
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="min-h-10 rounded-lg border border-slate-700 px-3.5 py-2 text-slate-200 hover:bg-slate-800 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="min-h-10 rounded-lg border border-slate-700 px-3.5 py-2 text-slate-200 hover:bg-slate-800 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(rejectTarget)}
        title="Reject Fee Challan?"
        message={
          rejectTarget
            ? `Are you sure you want to mark challan ${rejectTarget.challanNumber} (${rejectTarget.studentName}) as rejected? This clears any payment verification code and notifies the student.`
            : ''
        }
        confirmLabel="Reject Challan"
        destructive
        onConfirm={confirmReject}
        onCancel={() => setRejectTarget(null)}
      />
    </section>
  );
}
