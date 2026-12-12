import { useCallback, useEffect, useState } from 'react';
import { Award, BarChart3, CheckCircle2, Download, TrendingDown, TrendingUp } from 'lucide-react';
import { api } from '../../api/api.js';
import { downloadAuthenticatedCsv } from '../../api/downloadCsv.js';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import { Card, CardDescription, CardHeader, CardTitle } from '../../components/Card.jsx';
import StatCard from '../../components/StatCard.jsx';
import Button from '../../components/Button.jsx';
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
    <div className="space-y-6">
      <PageHeader
        title="Publish Results"
        description="Publish graded exam attempts to student transcripts, inspect course performance cards, and export CSV reports."
        actions={
          <Button
            variant="secondary"
            icon={Download}
            loading={exporting}
            onClick={handleExportCsv}
          >
            {exporting ? 'Exporting...' : 'Export Results CSV'}
          </Button>
        }
      />

      <ErrorAlert message={error} onRetry={loadData} />

      <Card padding="p-0 overflow-hidden">
        <div className="border-b border-[#E2E8F0] p-5 sm:p-6">
          <CardHeader>
            <CardTitle>Examinations Ready for Publication</CardTitle>
            <CardDescription>Publish or re-publish graded attempts per exam.</CardDescription>
          </CardHeader>
        </div>

        {exams.length === 0 ? (
          <div className="p-5 sm:p-6">
            <EmptyState
              icon={Award}
              title="No exams available"
              description="Create an exam entry first before publishing results."
            />
          </div>
        ) : (
          <Table className="rounded-none border-0 shadow-none">
            <TableHead>
              <tr>
                <TableHeaderCell>Course</TableHeaderCell>
                <TableHeaderCell>Exam Title</TableHeaderCell>
                <TableHeaderCell>Type</TableHeaderCell>
                <TableHeaderCell>Questions</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Action</TableHeaderCell>
              </tr>
            </TableHead>
            <TableBody>
              {exams.map((ex) => (
                <TableRow key={ex.id}>
                  <TableCell className="font-mono font-semibold whitespace-nowrap text-[#12355B]">
                    {ex.courseCode}
                  </TableCell>
                  <TableCell className="font-medium">{ex.title}</TableCell>
                  <TableCell className="text-xs font-semibold uppercase text-[#475569]">
                    {ex.type}
                  </TableCell>
                  <TableCell className="text-[#475569]">{ex.questionCount}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    <StatusBadge
                      status={ex.isResultPublished ? 'published' : 'draft'}
                      label={ex.isResultPublished ? 'Published' : 'Unpublished'}
                    />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Button
                      variant={ex.isResultPublished ? 'secondary' : 'primary'}
                      size="sm"
                      icon={CheckCircle2}
                      loading={publishingId === ex.id}
                      onClick={() => setPublishTarget(ex)}
                    >
                      {publishingId === ex.id
                        ? 'Publishing...'
                        : ex.isResultPublished
                          ? 'Re-Publish'
                          : 'Publish'}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">
              Per-Course Analytics Summary
            </h2>
            <p className="text-sm text-[#475569]">
              Average, highest, and lowest marks across published courses.
            </p>
          </div>
          {analytics.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              icon={Download}
              loading={exporting}
              onClick={handleExportCsv}
            >
              Export CSV
            </Button>
          )}
        </div>

        {analytics.length === 0 ? (
          <Card>
            <EmptyState
              icon={BarChart3}
              title="No exam results published yet"
              description="Publish an exam above to see per-course average, highest, and lowest marks."
            />
          </Card>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {analytics.map((a) => (
              <Card key={a.courseId}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#12355B]">
                      {a.courseCode}
                    </span>
                    <h3 className="font-heading text-base font-bold text-[#0F172A]">
                      {a.courseTitle}
                    </h3>
                  </div>
                  <StatusBadge status="navy" label={`${a.resultCount} graded`} />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <StatCard
                    icon={BarChart3}
                    tone="info"
                    label="Average"
                    value={a.averageMarks}
                    hint={`${a.averagePercentage}% mean`}
                    className="p-4"
                  />
                  <StatCard
                    icon={TrendingUp}
                    tone="success"
                    label="Highest"
                    value={a.highestMarks}
                    hint={`${a.highestPercentage}% peak`}
                    className="p-4"
                  />
                  <StatCard
                    icon={TrendingDown}
                    tone="warning"
                    label="Lowest"
                    value={a.lowestMarks}
                    hint={`${a.lowestPercentage}% min`}
                    className="p-4"
                  />
                </div>
              </Card>
            ))}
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
    </div>
  );
}
