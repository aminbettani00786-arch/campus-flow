import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorAlert from '../../components/ErrorAlert.jsx';
import { CardSkeleton } from '../../components/Skeleton.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';

export default function FeesPage() {
  const { toast } = useToast();
  const [challan, setChallan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');

  const loadChallan = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get('/api/fees/my-challan');
      setChallan(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadChallan();
  }, [loadChallan]);

  async function handlePay() {
    if (!challan) return;
    setPaying(true);
    try {
      const data = await api.post(`/api/fees/pay/${challan.id}`);
      toast.success(data.message);
      await loadChallan();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPaying(false);
    }
  }

  if (loading) {
    return <CardSkeleton count={2} />;
  }

  return (
    <section className="mx-auto max-w-2xl space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
      <h1 className="text-2xl font-semibold text-white">My Fee Challan</h1>
      <ErrorAlert message={error} onRetry={loadChallan} />

      {!challan && !error ? (
        <EmptyState
          title="No fee challan found"
          description="Contact the finance office if your semester challan has not been generated yet."
        />
      ) : (
        challan && (
          <div className="space-y-4 rounded-lg border border-slate-800 bg-slate-950/60 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-mono text-lg font-semibold text-cyan-300">
                  {challan.challanNumber}
                </div>
                <div className="text-xs text-slate-400">Due date: {challan.dueDate}</div>
              </div>
              <StatusBadge
                variant={
                  challan.status === 'paid'
                    ? 'success'
                    : challan.status === 'rejected'
                      ? 'danger'
                      : 'warning'
                }
                label={challan.status.toUpperCase()}
              />
            </div>

            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <span className="text-slate-400">Amount:</span>{' '}
                <span className="font-semibold text-white">
                  PKR {Number(challan.amount).toLocaleString()}
                </span>
              </div>
              {challan.verificationCode && (
                <div>
                  <span className="text-slate-400">Verification Code:</span>{' '}
                  <span className="font-mono font-semibold text-emerald-300">
                    {challan.verificationCode}
                  </span>
                </div>
              )}
            </div>

            {challan.status === 'generated' && (
              <button
                type="button"
                disabled={paying}
                onClick={handlePay}
                className="min-h-11 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {paying ? 'Processing Payment...' : 'Pay Challan Now'}
              </button>
            )}
          </div>
        )
      )}
    </section>
  );
}
