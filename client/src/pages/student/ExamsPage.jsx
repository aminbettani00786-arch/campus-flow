import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorAlert from '../../components/ErrorAlert.jsx';
import { TableSkeleton } from '../../components/Skeleton.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function ExamsPage() {
  const { toast } = useToast();
  const [datesheet, setDatesheet] = useState(null);
  const [onlineExams, setOnlineExams] = useState([]);
  const [activeAttempt, setActiveAttempt] = useState(null);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [startingId, setStartingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadExams = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ds, online] = await Promise.all([
        api.get('/api/exams/datesheet/my'),
        api.get('/api/exams/online'),
      ]);
      setDatesheet(ds);
      setOnlineExams(online.exams || []);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  async function startQuiz(examId) {
    setStartingId(examId);
    try {
      const data = await api.post(`/api/exams/${examId}/start`);
      setActiveAttempt(data);
      setAnswers(data.answers || {});
      toast.info(data.resumed ? 'Resumed your in-progress attempt.' : 'Quiz started!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setStartingId(null);
    }
  }

  async function selectAnswer(qId, optIdx) {
    const next = { ...answers, [String(qId)]: optIdx };
    setAnswers(next);
    if (!activeAttempt) return;
    setSaving(true);
    try {
      await api.patch(`/api/exams/${activeAttempt.examId}/answers`, {
        answers: { [String(qId)]: optIdx },
      });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function submitQuiz() {
    if (!activeAttempt) return;
    setSubmitting(true);
    try {
      const res = await api.post(`/api/exams/${activeAttempt.examId}/submit`, { answers });
      toast.success(`Submitted! Score: ${res.score} / ${res.totalMarks}`);
      setActiveAttempt(null);
      setAnswers({});
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <TableSkeleton rows={5} />;
  }

  return (
    <section className="space-y-6">
      <ErrorAlert message={error} onRetry={loadExams} />

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        <h1 className="text-2xl font-semibold text-white">My Exam Date Sheet</h1>

        {datesheet?.blocked ? (
          <div role="alert" className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-sm font-medium text-rose-200">
            {datesheet.message}
          </div>
        ) : !datesheet?.exams || datesheet.exams.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="No published exams on your date sheet"
              description="Your personalized exam schedule will appear here once published by administration."
            />
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {datesheet.exams.map((ex) => (
              <div
                key={ex.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-cyan-300">{ex.courseCode}</span>
                    <h2 className="font-medium text-white">{ex.title}</h2>
                    {Boolean(ex.isRevised) && <StatusBadge variant="warning" label="Revised" />}
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {ex.date} at {ex.startTime} ({ex.durationMinutes} min) · Room {ex.room} · {ex.totalMarks} marks
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
        <h2 className="text-xl font-semibold text-white">Online MCQ Exams</h2>
        {onlineExams.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="No online exams scheduled"
              description="Online quizzes and MCQ assessments will show up here when configured by faculty."
            />
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {onlineExams.map((ox) => (
              <div
                key={ox.id}
                className="flex flex-col justify-between gap-4 rounded-lg border border-slate-800 bg-slate-950/60 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-cyan-300">{ox.courseCode}</span>
                    <h3 className="font-medium text-white">{ox.title}</h3>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {ox.questionCount} questions · {ox.durationMinutes} min · Opens:{' '}
                    {new Date(ox.opensAt).toLocaleString()} · Closes:{' '}
                    {new Date(ox.closesAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={startingId === ox.id}
                  onClick={() => startQuiz(ox.id)}
                  className="min-h-10 shrink-0 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {startingId === ox.id ? 'Starting...' : 'Start / Resume'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {activeAttempt && (
        <div className="rounded-xl border border-cyan-500/40 bg-slate-900 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-white">
              Active Quiz Attempt ({activeAttempt.remainingSeconds}s remaining)
            </h2>
            <span className="text-xs text-slate-400">{saving ? 'Saving...' : 'Auto-saved'}</span>
          </div>

          <div className="mt-4 space-y-4">
            {activeAttempt.questions.map((q, idx) => (
              <fieldset key={q.id} className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
                <legend className="px-1 text-sm font-medium text-white">
                  {idx + 1}. {q.text} ({q.marks}m)
                </legend>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {q.options.map((opt, optIdx) => {
                    const checked = answers[String(q.id)] === optIdx;
                    return (
                      <label
                        key={optIdx}
                        className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs ${
                          checked
                            ? 'border-cyan-400 bg-cyan-500/15 text-white'
                            : 'border-slate-800 bg-slate-900 text-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          checked={checked}
                          onChange={() => selectAnswer(q.id, optIdx)}
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={submitQuiz}
              className="min-h-11 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Quiz'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
