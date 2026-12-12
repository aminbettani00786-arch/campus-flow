import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Search, ShieldCheck, XCircle } from 'lucide-react';
import { api } from '../api/api.js';
import { useToast } from '../context/ToastContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Card from '../components/Card.jsx';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorAlert from '../components/ErrorAlert.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { Input } from '../components/FormFields.jsx';
import { CardSkeleton } from '../components/Skeleton.jsx';

function describeVerifyResult(data) {
  if (!data) return null;
  if (data.genuine && data.status === 'paid') {
    return {
      tone: 'green',
      badgeStatus: 'paid',
      badge: 'Genuine · Paid',
      title: 'Genuine and Paid',
      sentence: 'This university fee challan and verification code are authentic and paid in full.',
      Icon: CheckCircle2,
    };
  }
  if (data.genuine && data.status === 'unpaid') {
    return {
      tone: 'amber',
      badgeStatus: 'unpaid',
      badge: 'Unpaid',
      title: 'Unpaid Fee Challan',
      sentence: 'This challan exists in the university ledger, but payment has not been completed yet.',
      Icon: AlertTriangle,
    };
  }
  if (data.status === 'rejected') {
    return {
      tone: 'red',
      badgeStatus: 'rejected',
      badge: 'Rejected',
      title: 'Challan Rejected',
      sentence: 'This fee challan was marked as rejected by university administration.',
      Icon: XCircle,
    };
  }
  if (data.status === 'not_found') {
    return {
      tone: 'red',
      badgeStatus: 'danger',
      badge: 'Not Found',
      title: 'Challan Not Found',
      sentence: 'No fee challan matches the challan number you entered.',
      Icon: XCircle,
    };
  }
  return {
    tone: 'red',
    badgeStatus: 'invalid',
    badge: 'Invalid',
    title: 'Invalid Verification Code',
    sentence: 'The verification code does not match this fee challan.',
    Icon: XCircle,
  };
}

const PANEL_TONES = {
  green: {
    box: 'border-emerald-300 bg-emerald-50 text-[#14532D]',
    iconWrap: 'border-emerald-200 bg-white text-[#15803D]',
  },
  amber: {
    box: 'border-amber-300 bg-amber-50 text-[#78350F]',
    iconWrap: 'border-amber-200 bg-white text-[#B45309]',
  },
  red: {
    box: 'border-red-300 bg-red-50 text-[#7F1D1D]',
    iconWrap: 'border-red-200 bg-white text-[#B91C1C]',
  },
};

export default function VerifyChallanPage() {
  const { toast } = useToast();
  const [challanNumber, setChallanNumber] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  async function runVerify() {
    const trimmedNo = challanNumber.trim();
    if (!trimmedNo) return;

    setLoading(true);
    setError('');
    setResult(null);
    try {
      const data = await api.get(
        `/api/fees/verify/${encodeURIComponent(trimmedNo)}?code=${encodeURIComponent(code.trim())}`,
        { skipAuth: true }
      );
      const described = describeVerifyResult(data);
      setResult(described);
      toast.info(`Verification result: ${described.badge}`);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleVerify(e) {
    e.preventDefault();
    runVerify();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Verify Fee Challan"
        description="Public verification portal. Confirm whether an official university challan is genuine, paid, unpaid, rejected, or invalid."
      />

      <Card>
        <div className="mb-5 flex items-center gap-2.5 text-sm font-semibold text-[#12355B]">
          <ShieldCheck className="h-5 w-5 text-[#12355B]" aria-hidden="true" />
          <span>Official Challan Authenticity Check</span>
        </div>

        <form onSubmit={handleVerify} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="verify-challan-no"
              label="Challan Number"
              type="text"
              value={challanNumber}
              onChange={(e) => setChallanNumber(e.target.value)}
              placeholder="e.g. CH-2027S-00040"
              required
            />

            <Input
              id="verify-code"
              label="Verification Code"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. T3VPD4EV"
              helperText="Optional for unpaid or rejected checks."
            />
          </div>

          <Button type="submit" loading={loading} icon={Search} className="w-full" size="lg">
            {loading ? 'Verifying Challan...' : 'Verify Challan'}
          </Button>
        </form>

        <div className="mt-5">
          <ErrorAlert message={error} onRetry={challanNumber.trim() ? runVerify : undefined} />
        </div>

        {loading && (
          <div className="mt-5">
            <CardSkeleton count={1} />
          </div>
        )}

        {!loading && result && (
          <div
            role="status"
            className={`mt-6 rounded-xl border-2 p-6 ${PANEL_TONES[result.tone].box}`}
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border ${
                  PANEL_TONES[result.tone].iconWrap
                }`}
              >
                <result.Icon className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-heading text-xl font-bold">{result.title}</h2>
                  <StatusBadge status={result.badgeStatus} label={result.badge} />
                </div>
                <p className="mt-2 text-sm leading-relaxed font-medium">{result.sentence}</p>
              </div>
            </div>
          </div>
        )}

        {!loading && !result && !error && (
          <div className="mt-6">
            <EmptyState
              icon={ShieldCheck}
              title="Ready to verify a challan"
              description="Enter a challan number and verification code above to inspect its official university status."
            />
          </div>
        )}
      </Card>
    </div>
  );
}
