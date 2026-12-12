import { useCallback, useEffect, useState } from 'react';
import { Receipt } from 'lucide-react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/Card.jsx';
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
import { formatDate } from '../../utils/formatDate.js';

const PAGE_SIZE = 10;

export default function AdminChallansPage() {
  const { toast } = useToast();
  const [challans, setChallans] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [error, setError] = useState('');

  const isSearching = searchQuery.trim().length > 0;

  const loadChallans = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        page: isSearching ? '1' : String(page),
        limit: isSearching ? '100' : String(PAGE_SIZE),
      });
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
  }, [page, statusFilter, isSearching]);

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

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredRows = isSearching
    ? challans.filter((c) => {
        const hay = `${c.challanNumber} ${c.studentName} ${c.rollNumber}`.toLowerCase();
        return hay.includes(normalizedQuery);
      })
    : challans;

  const displayTotal = isSearching ? filteredRows.length : pagination.total;
  const displayTotalPages = isSearching
    ? Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE))
    : Math.max(1, pagination.totalPages);
  const safePage = Math.min(page, displayTotalPages);
  const displayRows = isSearching
    ? filteredRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
    : filteredRows;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Challan Management (${displayTotal})`}
        description="Filter challans by payment status, search by student or challan number, and mark invalid challans rejected."
      />

      <Card padding="p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Quick status filters">
            {[
              { value: '', label: 'All' },
              { value: 'generated', label: 'Generated (Unpaid)' },
              { value: 'paid', label: 'Paid' },
              { value: 'rejected', label: 'Rejected' },
            ].map((item) => {
              const active = statusFilter === item.value;
              return (
                <button
                  key={item.value || 'all'}
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setStatusFilter(item.value);
                  }}
                  className={`min-h-10 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-[#12355B] bg-[#12355B] text-white'
                      : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Input
              id="challan-search"
              type="search"
              label="Search Challans"
              placeholder="Challan #, name, or roll..."
              value={searchQuery}
              onChange={(e) => {
                setPage(1);
                setSearchQuery(e.target.value);
              }}
              className="w-full sm:w-64"
            />
            <Select
              id="challan-status-filter"
              label="Status"
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              className="w-full sm:w-44"
            >
              <option value="">All Statuses</option>
              <option value="generated">Generated (Unpaid)</option>
              <option value="paid">Paid</option>
              <option value="rejected">Rejected</option>
            </Select>
          </div>
        </div>
      </Card>

      <ErrorAlert message={error} onRetry={loadChallans} />

      {loading ? (
        <TableSkeleton rows={6} />
      ) : displayRows.length === 0 ? (
        <Card>
          <EmptyState
            icon={Receipt}
            title="No challans match your criteria"
            description="Try clearing the search query or switching the status filter above."
          />
        </Card>
      ) : (
        <Card padding="p-0 overflow-hidden">
          <Table className="rounded-none border-0 shadow-none">
            <TableHead>
              <tr>
                <TableHeaderCell>Challan #</TableHeaderCell>
                <TableHeaderCell>Student</TableHeaderCell>
                <TableHeaderCell>Amount</TableHeaderCell>
                <TableHeaderCell>Due Date</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Action</TableHeaderCell>
              </tr>
            </TableHead>
            <TableBody>
              {displayRows.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono font-semibold whitespace-nowrap text-[#12355B]">
                    {c.challanNumber}
                  </TableCell>
                  <TableCell>
                    <span className="font-medium text-[#0F172A]">{c.studentName}</span>{' '}
                    <span className="text-xs text-[#475569]">({c.rollNumber})</span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-medium">
                    PKR {Number(c.amount).toLocaleString()}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-[#475569]">
                    {formatDate(c.dueDate)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <StatusBadge status={c.status} label={c.status} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {c.status !== 'rejected' && (
                      <Button
                        variant="danger"
                        size="sm"
                        loading={rejectingId === c.id}
                        onClick={() => setRejectTarget(c)}
                      >
                        {rejectingId === c.id ? 'Rejecting...' : 'Reject'}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <TablePagination
            page={safePage}
            totalPages={displayTotalPages}
            total={displayTotal}
            label="challans"
            onPageChange={setPage}
          />
        </Card>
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
    </div>
  );
}
