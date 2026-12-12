import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { TableSkeleton } from '../../components/Skeleton.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AdminChallansPage() {
  const { toast } = useToast();
  const [challans, setChallans] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const loadChallans = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '10' });
      if (statusFilter) qs.set('status', statusFilter);
      const data = await api.get(`/api/fees?${qs.toString()}`);
      setChallans(data.challans || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    loadChallans();
  }, [loadChallans]);

  async function rejectChallan(id) {
    try {
      const data = await api.patch(`/api/fees/${id}/reject`);
      toast.success(data.message);
      await loadChallans();
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-white">Fee Challans ({pagination.total})</h1>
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
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
          >
            <option value="">All</option>
            <option value="generated">Generated (Unpaid)</option>
            <option value="paid">Paid</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Student fee challans</caption>
              <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <tr>
                  <th scope="col" className="py-2 pr-4">Challan #</th>
                  <th scope="col" className="py-2 pr-4">Student</th>
                  <th scope="col" className="py-2 pr-4">Amount</th>
                  <th scope="col" className="py-2 pr-4">Status</th>
                  <th scope="col" className="py-2 pr-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {challans.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-4 font-mono text-cyan-300">{c.challanNumber}</td>
                    <td className="py-2.5 pr-4 text-white">
                      {c.studentName} <span className="text-xs text-slate-400">({c.rollNumber})</span>
                    </td>
                    <td className="py-2.5 pr-4 text-slate-200">PKR {Number(c.amount).toLocaleString()}</td>
                    <td className="py-2.5 pr-4">
                      <StatusBadge
                        variant={
                          c.status === 'paid' ? 'success' : c.status === 'rejected' ? 'danger' : 'warning'
                        }
                        label={c.status}
                      />
                    </td>
                    <td className="py-2.5 pr-4">
                      {c.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => rejectChallan(c.id)}
                          className="rounded bg-rose-500/20 px-2.5 py-1 text-xs font-medium text-rose-300 hover:bg-rose-500/30"
                        >
                          Reject
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-2 text-xs text-slate-400">
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded border border-slate-700 px-3 py-1 text-slate-200 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border border-slate-700 px-3 py-1 text-slate-200 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
