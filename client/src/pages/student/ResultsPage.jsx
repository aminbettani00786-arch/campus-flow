import { useEffect, useState } from 'react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { TableSkeleton } from '../../components/Skeleton.jsx';

export default function ResultsPage() {
  const { toast } = useToast();
  const [cgpaData, setCgpaData] = useState(null);
  const [results, setResults] = useState([]);
  const [scale, setScale] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [cJson, rJson] = await Promise.all([
          api.get('/api/results/cgpa'),
          api.get('/api/results/my'),
        ]);
        if (!active) return;
        setCgpaData(cJson);
        setResults(rJson.results || []);
        setScale(cJson.gradingScale || rJson.gradingScale || []);
      } catch (err) {
        if (active) {
          setError(err.message);
          toast.error(err.message);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <TableSkeleton rows={6} />;
  }

  return (
    <section className="space-y-6">
      {error && (
        <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {cgpaData && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h1 className="text-2xl font-semibold text-white">Academic Transcript &amp; CGPA</h1>
            <div className="text-lg font-bold text-cyan-300">
              CGPA: {cgpaData.cgpa} ({cgpaData.totalCredits} credits)
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            {cgpaData.semesters.map((s) => (
              <div key={s.semester} className="rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-2 text-xs">
                <div className="text-slate-400">Semester {s.semester}</div>
                <div className="text-sm font-semibold text-white">
                  GPA {s.gpa} ({s.creditHours} cr)
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <h2 className="text-lg font-medium text-white">Published Course Results ({results.length})</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Published historical and current semester results</caption>
            <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
              <tr>
                <th scope="col" className="py-2 pr-4">Sem</th>
                <th scope="col" className="py-2 pr-4">Course</th>
                <th scope="col" className="py-2 pr-4">Title</th>
                <th scope="col" className="py-2 pr-4">Marks</th>
                <th scope="col" className="py-2 pr-4">Grade</th>
                <th scope="col" className="py-2 pr-4">GP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {results.map((r) => (
                <tr key={r.id}>
                  <td className="py-2 pr-4 text-slate-300">{r.semester}</td>
                  <td className="py-2 pr-4 font-mono text-cyan-300">{r.courseCode}</td>
                  <td className="py-2 pr-4 text-slate-200">{r.courseTitle}</td>
                  <td className="py-2 pr-4 text-slate-200">
                    {r.marks}/{r.totalMarks} ({r.percentage}%)
                  </td>
                  <td className="py-2 pr-4 font-semibold text-white">{r.grade}</td>
                  <td className="py-2 pr-4 text-slate-300">{r.gradePoints}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <h2 className="text-lg font-medium text-white">Official 9-Grade Scale</h2>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
          {scale.map((band) => (
            <div key={band.grade} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-center text-xs">
              <div className="text-base font-bold text-cyan-300">{band.grade}</div>
              <div className="text-slate-300">{band.minMarks}%+</div>
              <div className="text-slate-400">{band.gradePoints.toFixed(2)} GP</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
