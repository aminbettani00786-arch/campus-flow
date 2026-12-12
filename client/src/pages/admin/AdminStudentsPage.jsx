import { useCallback, useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/Card.jsx';
import { Input } from '../../components/FormFields.jsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TablePagination,
  TableRow,
} from '../../components/Table.jsx';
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
    <div className="space-y-6">
      <PageHeader
        title={`Students Directory (${pagination.total})`}
        description="Search enrolled students by name or roll number and check fee clearance standing."
        actions={
          <Input
            id="students-directory-search"
            type="search"
            aria-label="Search students by name or roll number"
            placeholder="Search name or roll number..."
            value={query}
            onChange={(e) => {
              setPage(1);
              setQuery(e.target.value);
            }}
            className="w-full sm:w-72"
          />
        }
      />

      <ErrorAlert message={error} onRetry={loadStudents} />

      {loading ? (
        <TableSkeleton rows={6} />
      ) : students.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title="No matching students"
            description={query ? `No student matched "${query}".` : 'No students available.'}
          />
        </Card>
      ) : (
        <Card padding="p-0 overflow-hidden">
          <Table className="rounded-none border-0 shadow-none">
            <TableHead>
              <tr>
                <TableHeaderCell>Roll Number</TableHeaderCell>
                <TableHeaderCell>Name</TableHeaderCell>
                <TableHeaderCell>Program</TableHeaderCell>
                <TableHeaderCell>Semester</TableHeaderCell>
                <TableHeaderCell>Fee Status</TableHeaderCell>
              </tr>
            </TableHead>
            <TableBody>
              {students.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-mono font-semibold whitespace-nowrap text-[#12355B]">
                    {s.rollNumber}
                  </TableCell>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell className="text-[#475569]">{s.program || s.department}</TableCell>
                  <TableCell className="text-[#475569]">{s.semester}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    <StatusBadge
                      status={s.feeDefaulter ? 'rejected' : 'paid'}
                      label={s.feeDefaulter ? 'Defaulter' : 'Clear'}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <TablePagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            label="students"
            onPageChange={setPage}
          />
        </Card>
      )}
    </div>
  );
}
