import { useCallback, useEffect, useState } from 'react';
import { Award, BookMarked, ChevronDown, GraduationCap } from 'lucide-react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import { Card, CardDescription, CardHeader, CardTitle } from '../../components/Card.jsx';
import StatCard from '../../components/StatCard.jsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '../../components/Table.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorAlert from '../../components/ErrorAlert.jsx';
import { TableSkeleton } from '../../components/Skeleton.jsx';

function gradeChipStatus(grade) {
  const g = String(grade || '').toUpperCase();
  if (g === 'A' || g === 'A-' || g === 'B+') return 'paid';
  if (g === 'B' || g === 'B-' || g === 'C+') return 'info';
  if (g === 'C' || g === 'D') return 'unpaid';
  if (g === 'F') return 'rejected';
  return 'navy';
}

export default function ResultsPage() {
  const { toast } = useToast();
  const [cgpaData, setCgpaData] = useState(null);
  const [results, setResults] = useState([]);
  const [scale, setScale] = useState([]);
  const [scaleOpen, setScaleOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadResults = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cJson, rJson] = await Promise.all([
        api.get('/api/results/cgpa'),
        api.get('/api/results/my'),
      ]);
      setCgpaData(cJson);
      setResults(rJson.results || []);
      setScale(cJson.gradingScale || rJson.gradingScale || []);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadResults();
  }, [loadResults]);

  if (loading) {
    return <TableSkeleton rows={6} />;
  }

  const semStatsBySem = new Map((cgpaData?.semesters || []).map((s) => [s.semester, s]));
  const resultsBySemester = new Map();
  for (const r of results) {
    if (!resultsBySemester.has(r.semester)) {
      resultsBySemester.set(r.semester, []);
    }
    resultsBySemester.get(r.semester).push(r);
  }
  const semesterNumbers = Array.from(resultsBySemester.keys()).sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Transcript & CGPA"
        description="Cumulative grade point average, semester-by-semester grade reports, and official university grading policy."
      />

      <ErrorAlert message={error} onRetry={loadResults} />

      {cgpaData && (
        <Card className="border-t-4 border-t-[#12355B]">
          <CardHeader className="mb-4">
            <CardTitle>CGPA Summary</CardTitle>
            <CardDescription>
              Weighted across all published historical and current-term examination results.
            </CardDescription>
          </CardHeader>

          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              icon={Award}
              tone="navy"
              label="Cumulative CGPA"
              value={cgpaData.cgpa}
              hint="Out of 4.00 scale"
            />
            <StatCard
              icon={BookMarked}
              tone="info"
              label="Graded Credits"
              value={cgpaData.totalCredits}
              hint="Credit hours evaluated"
            />
            <StatCard
              icon={GraduationCap}
              tone="success"
              label="Semesters Completed"
              value={semesterNumbers.length}
              hint={`${results.length} published course result(s)`}
            />
          </div>
        </Card>
      )}

      {results.length === 0 ? (
        <Card>
          <EmptyState
            icon={Award}
            title="No published results yet"
            description="Once exam marks are published by administration, your semester grades and CGPA will appear here."
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {semesterNumbers.map((sem) => {
            const semRows = resultsBySemester.get(sem) || [];
            const semMeta = semStatsBySem.get(sem);
            return (
              <Card key={sem} padding="p-0 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4 sm:px-6">
                  <div>
                    <h2 className="font-heading text-lg font-bold text-[#0F172A]">
                      Semester {sem}
                    </h2>
                    <p className="text-xs text-[#475569]">
                      {semRows.length} course(s)
                      {semMeta ? ` · ${semMeta.creditHours} credit hours` : ''}
                    </p>
                  </div>
                  {semMeta && (
                    <StatusBadge
                      status="navy"
                      label={`Semester GPA: ${semMeta.gpa}`}
                    />
                  )}
                </div>

                <Table className="rounded-none border-0 shadow-none">
                  <TableHead>
                    <tr>
                      <TableHeaderCell>Course</TableHeaderCell>
                      <TableHeaderCell>Title</TableHeaderCell>
                      <TableHeaderCell>Marks</TableHeaderCell>
                      <TableHeaderCell>Grade</TableHeaderCell>
                      <TableHeaderCell>Grade Points</TableHeaderCell>
                    </tr>
                  </TableHead>
                  <TableBody>
                    {semRows.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-mono font-semibold whitespace-nowrap text-[#12355B]">
                          {r.courseCode}
                        </TableCell>
                        <TableCell className="font-medium">{r.courseTitle}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          {r.marks}/{r.totalMarks}{' '}
                          <span className="text-xs text-[#475569]">({r.percentage}%)</span>
                        </TableCell>
                        <TableCell>
                          <StatusBadge
                            status={gradeChipStatus(r.grade)}
                            dot={false}
                            label={r.grade}
                          />
                        </TableCell>
                        <TableCell className="font-semibold text-[#475569]">
                          {r.gradePoints}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            );
          })}
        </div>
      )}

      {scale.length > 0 && (
        <Card padding="p-0 overflow-hidden">
          <button
            type="button"
            onClick={() => setScaleOpen((o) => !o)}
            aria-expanded={scaleOpen}
            className="flex min-h-12 w-full items-center justify-between px-5 py-4 text-left sm:px-6"
          >
            <div>
              <h2 className="font-heading text-base font-bold text-[#0F172A]">
                Official 9-Grade Scale
              </h2>
              <p className="text-xs text-[#475569]">
                Click to {scaleOpen ? 'hide' : 'view'} minimum percentage thresholds and grade points.
              </p>
            </div>
            <ChevronDown
              className={`h-5 w-5 shrink-0 text-[#475569] transition-transform ${
                scaleOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {scaleOpen && (
            <div className="border-t border-[#E2E8F0] p-5 sm:p-6">
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-9">
                {scale.map((band) => (
                  <div
                    key={band.grade}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center text-xs"
                  >
                    <div className="font-heading text-base font-bold text-[#12355B]">
                      {band.grade}
                    </div>
                    <div className="mt-0.5 font-medium text-[#0F172A]">{band.minMarks}%+</div>
                    <div className="text-[#475569]">{band.gradePoints.toFixed(2)} GP</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
