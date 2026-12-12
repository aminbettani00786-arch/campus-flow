import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCircle2, Copy, CreditCard, Shield, ShieldCheck } from 'lucide-react';
import { api } from '../../api/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import { Card } from '../../components/Card.jsx';
import Button from '../../components/Button.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ErrorAlert from '../../components/ErrorAlert.jsx';
import { CardSkeleton } from '../../components/Skeleton.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { formatDate } from '../../utils/formatDate.js';

export default function FeesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [challan, setChallan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [confirmPay, setConfirmPay] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const loadChallan = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get('/api/fees/my-challan');
      setChallan(data);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadChallan();
  }, [loadChallan]);

  async function confirmAndPay() {
    if (!challan) return;
    setConfirmPay(false);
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

  async function handleCopyCode() {
    if (!challan?.verificationCode) return;
    try {
      await navigator.clipboard.writeText(challan.verificationCode);
      setCopied(true);
      toast.success('Verification code copied to clipboard.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Unable to copy automatically. Please select and copy the code.');
    }
  }

  if (loading) {
    return <CardSkeleton count={2} />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="My Fee Challan"
        description="Official semester tuition challan, payment authorization, and verification receipt."
      />

      <ErrorAlert message={error} onRetry={loadChallan} />

      {!challan && !error ? (
        <Card>
          <EmptyState
            icon={CreditCard}
            title="No fee challan found"
            description="Contact the finance office if your semester challan has not been generated yet."
          />
        </Card>
      ) : (
        challan && (
          <Card padding="p-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#12355B] px-6 py-4 text-white">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#C9A227]/60 bg-[#0E2A48]">
                  <Shield className="h-5 w-5 text-[#C9A227]" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-heading text-base font-bold">CampusFlow University</p>
                  <p className="text-[11px] uppercase tracking-wider text-[#CBD5E1]">
                    Official Student Tuition Fee Challan
                  </p>
                </div>
              </div>
              <StatusBadge
                status={
                  challan.status === 'paid'
                    ? 'paid'
                    : challan.status === 'rejected'
                      ? 'rejected'
                      : 'unpaid'
                }
                label={challan.status.toUpperCase()}
              />
            </div>

            <div className="p-6">
              <dl className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Challan Number
                  </dt>
                  <dd className="mt-1 font-mono text-lg font-bold text-[#12355B]">
                    {challan.challanNumber}
                  </dd>
                </div>

                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Student
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-[#0F172A]">
                    {user?.name}{' '}
                    <span className="font-mono text-xs font-normal text-[#475569]">
                      ({user?.rollNumber})
                    </span>
                  </dd>
                </div>

                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Payable Amount
                  </dt>
                  <dd className="mt-1 font-heading text-xl font-bold text-[#0F172A]">
                    PKR {Number(challan.amount).toLocaleString()}
                  </dd>
                </div>

                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <dt className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Due Date
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-[#0F172A]">
                    {formatDate(challan.dueDate)}
                  </dd>
                </div>
              </dl>

              {challan.status === 'paid' && challan.verificationCode && (
                <div className="mt-6 rounded-xl border-2 border-emerald-200 bg-emerald-50 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#15803D]">
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        <span>Official Payment Verification Code</span>
                      </div>
                      <p className="mt-1.5 font-mono text-2xl font-bold tracking-widest text-[#0F172A]">
                        {challan.verificationCode}
                      </p>
                      <p className="mt-1 text-xs text-[#14532D]">
                        Keep this code safe. Anyone can confirm receipt authenticity on the{' '}
                        <Link to="/verify-challan" className="font-semibold underline">
                          Verify Challan
                        </Link>{' '}
                        page.
                      </p>
                    </div>

                    <Button
                      variant="secondary"
                      icon={copied ? Check : Copy}
                      onClick={handleCopyCode}
                    >
                      {copied ? 'Copied' : 'Copy Code'}
                    </Button>
                  </div>
                </div>
              )}

              {challan.status === 'generated' && (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-5">
                  <p className="text-xs text-[#475569]">
                    Confirm payment to clear your account and generate your verification code immediately.
                  </p>
                  <Button
                    variant="primary"
                    size="lg"
                    icon={CheckCircle2}
                    loading={paying}
                    onClick={() => setConfirmPay(true)}
                  >
                    {paying ? 'Processing Payment...' : 'Pay Challan Now'}
                  </Button>
                </div>
              )}
            </div>
          </Card>
        )
      )}

      <ConfirmDialog
        open={confirmPay}
        title="Confirm Fee Payment?"
        message={
          challan
            ? `Authorize payment of PKR ${Number(challan.amount).toLocaleString()} for challan ${challan.challanNumber}? This action will mark your fee paid and issue a verification code.`
            : ''
        }
        confirmLabel="Pay Now"
        destructive={false}
        onConfirm={confirmAndPay}
        onCancel={() => setConfirmPay(false)}
      />
    </div>
  );
}
