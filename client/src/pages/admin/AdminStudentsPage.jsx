import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorAlert from '../../components/ErrorAlert.jsx';
import { TableSkeleton } from '../../components/Skeleton.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function AdminStudentsPage() {
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [students, setStudents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '15' });
      if (query.trim()) qs.set('q', query.trim());
      const data = await api.get(`/api/admin/students?${qs.toString()}`);
      setStudents(data.students || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, query]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  return (
    <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-white">Students ({pagination.total})</h1>
        <input
          type="search"
          aria-label="Search students by name or roll number"
          placeholder="Search name or roll number..."
          value={query}
          onChange={(e) => {
            setPage(1);
            setQuery(e.target.value);
          }}
          className="min-h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white sm:max-w-xs"
        />
      </div>

      <ErrorAlert message={error} onRetry={loadStudents} />

      {loading ? (
        <TableSkeleton rows={6} />
      ) : students.length === 0 ? (
        <EmptyState
          title="No matching students"
          description={query ? `No student matched "${query}".` : 'No students available.'}
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <caption className="sr-only">Student directory</caption>
              <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <tr>
                  <th scope="col" className="py-2 pr-4">Roll Number</th>
                  <th scope="col" className="py-2 pr-4">Name</th>
                  <th scope="col" className="py-2 pr-4">Program</th>
                  <th scope="col" className="py-2 pr-4">Sem</th>
                  <th scope="col" className="py-2 pr-4">Fee Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {students.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-4 font-mono whitespace-nowrap text-cyan-300">{s.rollNumber}</td>
                    <td className="py-2.5 pr-4 text-white">{s.name}</td>
                    <td className="py-2.5 pr-4 text-slate-300">{s.program || s.department}</td>
                    <td className="py-2.5 pr-4 text-slate-300">{s.semester}</td>
                    <td className="py-2.5 pr-4 whitespace-nowrap">
                      <StatusBadge
                        variant={s.feeDefaulter ? 'danger' : 'success'}
                        label={s.feeDefaulter ? 'Defaulter' : 'Clear'}
                      />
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
    </section>
  );
}
