import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Send,
} from 'lucide-react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import { Card } from '../../components/Card.jsx';
import Button from '../../components/Button.jsx';
import Alert from '../../components/Alert.jsx';
import ProgressBar from '../../components/ProgressBar.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorAlert from '../../components/ErrorAlert.jsx';
import { CardSkeleton } from '../../components/Skeleton.jsx';
import Spinner from '../../components/Spinner.jsx';

function formatCountdown(totalSeconds) {
  const safe = Math.max(0, Number(totalSeconds) || 0);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export default function TakeExamPage() {
  const { examId } = useParams();
  const { toast } = useToast();

  const [attempt, setAttempt] = useState(null);
  const [answers, setAnswers] = useState({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState('idle'); // idle | saving | saved | error
  const [submitting, setSubmitting] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submissionResult, setSubmissionResult] = useState(null);
  const [error, setError] = useState('');

  const startOrResume = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.post(`/api/exams/${examId}/start`);
      setAttempt(data);
      setAnswers(data.answers || {});
      setSecondsLeft(data.remainingSeconds ?? 0);
      setCurrentIndex(0);
      setSaveState('saved');
      toast.info(data.resumed ? 'Resumed your in-progress attempt.' : 'Exam started.');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [examId]);

  useEffect(() => {
    startOrResume();
  }, [startOrResume]);

  useEffect(() => {
    if (!attempt || submissionResult || secondsLeft <= 0) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [attempt, submissionResult, secondsLeft > 0]);

  async function selectAnswer(qId, optIdx) {
    const next = { ...answers, [String(qId)]: optIdx };
    setAnswers(next);
    if (!attempt) return;
    setSaveState('saving');
    try {
      await api.patch(`/api/exams/${attempt.examId}/answers`, {
        answers: { [String(qId)]: optIdx },
      });
      setSaveState('saved');
    } catch (err) {
      setSaveState('error');
      toast.error(err.message);
    }
  }

  async function handleConfirmSubmit() {
    if (!attempt) return;
    setConfirmSubmit(false);
    setSubmitting(true);
    try {
      const res = await api.post(`/api/exams/${attempt.examId}/submit`, { answers });
      setSubmissionResult(res);
      toast.success(`Exam submitted! Score: ${res.score} / ${res.totalMarks}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <CardSkeleton count={3} />;
  }

  const questions = attempt?.questions || [];
  const answeredCount = questions.filter((q) => answers[String(q.id)] !== undefined).length;
  const activeQuestion = questions[currentIndex] || null;
  const isUrgent = secondsLeft < 300;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Online Assessment #${examId}`}
        description="Select one answer per question. All responses are automatically saved to the server."
        actions={
          <Link
            to="/student/exams"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Exams</span>
          </Link>
        }
      />

      <ErrorAlert message={error} onRetry={startOrResume} />

      {submissionResult ? (
        <Card className="border-2 border-emerald-200 bg-emerald-50/40 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-200 bg-white text-[#15803D]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-heading text-2xl font-bold text-[#0F172A]">
            Exam Submitted Successfully
          </h2>
          <p className="mt-2 text-sm text-[#475569]">
            Your answers have been graded and recorded.
          </p>
          <p className="mt-4 font-heading text-3xl font-bold text-[#12355B]">
            {submissionResult.score} / {submissionResult.totalMarks}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/student/exams"
              className="inline-flex min-h-10 items-center rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              Return to Exams
            </Link>
            <Link
              to="/student/results"
              className="inline-flex min-h-10 items-center rounded-lg bg-[#12355B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0E2A48]"
            >
              View Results &amp; CGPA
            </Link>
          </div>
        </Card>
      ) : attempt && questions.length === 0 ? (
        <Card>
          <EmptyState
            title="No questions loaded for this assessment"
            description="Please return to the exams overview and contact faculty if this exam has missing questions."
          />
        </Card>
      ) : (
        attempt &&
        activeQuestion && (
          <>
            <div className="sticky top-16 z-20 rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-sm sm:px-6 sm:py-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 sm:px-3.5 sm:py-2 ${
                      isUrgent
                        ? 'border-red-300 bg-red-50 text-[#B91C1C]'
                        : 'border-[#D5E0EC] bg-[#EEF2F7] text-[#12355B]'
                    }`}
                  >
                    <Clock className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
                    <span className="font-mono text-lg font-bold tracking-tight sm:text-2xl">
                      {formatCountdown(secondsLeft)}
                    </span>
                  </div>
                  <div className="text-xs text-[#475569]">
                    <p className="font-semibold text-[#0F172A]">
                      Question {currentIndex + 1} of {questions.length}
                    </p>
                    <p className="hidden sm:block">
                      {isUrgent
                        ? 'Less than 5 minutes remaining!'
                        : 'Time remaining before auto-cutoff'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold">
                    {saveState === 'saving' ? (
                      <>
                        <Spinner size="xs" label="Saving" />
                        <span className="text-[#475569]">Saving...</span>
                      </>
                    ) : saveState === 'error' ? (
                      <span className="text-[#B91C1C]">Save failed</span>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                        <span className="text-[#15803D]">Saved</span>
                      </>
                    )}
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    icon={Send}
                    loading={submitting}
                    onClick={() => setConfirmSubmit(true)}
                  >
                    {submitting ? 'Submitting...' : 'Submit'}
                  </Button>
                </div>
              </div>

              <div className="mt-3">
                <ProgressBar
                  value={answeredCount}
                  max={questions.length}
                  label="Answer Progress"
                  hint={`${answeredCount} of ${questions.length} answered`}
                />
              </div>
            </div>

            {secondsLeft === 0 && (
              <Alert
                variant="warning"
                title="Time Expired"
                message="Your countdown has reached 00:00. Any late submission will be finalized by the server."
              />
            )}

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <Card>
                  <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    <span>Question {currentIndex + 1}</span>
                    <span>{activeQuestion.marks} mark(s)</span>
                  </div>

                  <fieldset className="mt-4">
                    <legend className="font-heading text-lg font-bold text-[#0F172A]">
                      {activeQuestion.text}
                    </legend>

                    <div className="mt-5 space-y-3">
                      {activeQuestion.options.map((opt, optIdx) => {
                        const checked = answers[String(activeQuestion.id)] === optIdx;
                        return (
                          <label
                            key={optIdx}
                            className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition ${
                              checked
                                ? 'border-[#12355B] bg-[#EEF2F7] font-semibold text-[#12355B]'
                                : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#94A3B8] hover:bg-[#F8FAFC]'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`question-${activeQuestion.id}`}
                              checked={checked}
                              onChange={() => selectAnswer(activeQuestion.id, optIdx)}
                              className="h-4 w-4 accent-[#12355B]"
                            />
                            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#CBD5E1] bg-white font-mono text-xs font-bold text-[#475569]">
                              {String.fromCharCode(65 + optIdx)}
                            </span>
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
                    <Button
                      variant="secondary"
                      icon={ArrowLeft}
                      disabled={currentIndex === 0}
                      onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                    >
                      Previous
                    </Button>

                    {currentIndex < questions.length - 1 ? (
                      <Button
                        variant="primary"
                        onClick={() =>
                          setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))
                        }
                      >
                        <span>Next</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        icon={Send}
                        loading={submitting}
                        onClick={() => setConfirmSubmit(true)}
                      >
                        Submit Exam
                      </Button>
                    )}
                  </div>
                </Card>
              </div>

              <div className="lg:col-span-4">
                <Card>
                  <h2 className="font-heading text-base font-bold text-[#0F172A]">
                    Question Navigator
                  </h2>
                  <p className="mt-1 text-xs text-[#475569]">
                    Jump directly to any question. Green indicates an answer is saved.
                  </p>

                  <div className="mt-4 grid grid-cols-5 gap-2">
                    {questions.map((q, idx) => {
                      const isAnswered = answers[String(q.id)] !== undefined;
                      const isCurrent = idx === currentIndex;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setCurrentIndex(idx)}
                          aria-label={`Question ${idx + 1}${isAnswered ? ', answered' : ', unanswered'}`}
                          aria-current={isCurrent ? 'step' : undefined}
                          className={`min-h-10 rounded-lg border font-mono text-xs font-bold transition ${
                            isCurrent
                              ? 'border-[#12355B] bg-[#12355B] text-white ring-2 ring-[#C9A227]'
                              : isAnswered
                                ? 'border-emerald-300 bg-emerald-50 text-[#15803D] hover:bg-emerald-100'
                                : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </Card>
              </div>
            </div>
          </>
        )
      )}

      <ConfirmDialog
        open={confirmSubmit}
        title="Submit Online Exam?"
        message={`You have answered ${answeredCount} of ${questions.length} question(s). Once submitted, your answers are finalized and cannot be changed.`}
        confirmLabel="Submit Exam"
        destructive={false}
        onConfirm={handleConfirmSubmit}
        onCancel={() => setConfirmSubmit(false)}
      />
    </div>
  );
}
