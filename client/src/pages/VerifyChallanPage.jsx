import { useState } from 'react';
import { api } from '../api/api.js';
import { useToast } from '../context/ToastContext.jsx';
import ErrorAlert from '../components/ErrorAlert.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

function describeVerifyResult(data) {
  if (!data) return null;
  if (data.genuine && data.status === 'paid') {
    return {
      variant: 'success',
      badge: 'Genuine · Paid',
      title: 'Genuine & Paid Challan',
      detail: 'This fee challan and verification code are authentic and paid.',
    };
  }
  if (data.genuine && data.status === 'unpaid') {
    return {
      variant: 'warning',
      badge: 'Genuine · Unpaid',
      title: 'Unpaid Challan',
      detail: 'This challan number exists in the system, but payment has not been completed yet.',
    };
  }
  if (data.status === 'rejected') {
    return {
      variant: 'danger',
      badge: 'Rejected',
      title: 'Challan Rejected',
      detail: 'This fee challan was marked as rejected by administration.',
    };
  }
  if (data.status === 'not_found') {
    return {
      variant: 'danger',
      badge: 'Invalid · Not Found',
      title: 'Challan Not Found',
      detail: 'No challan matches the supplied challan number.',
    };
  }
  return {
    variant: 'danger',
    badge: 'Invalid',
    title: 'Invalid Verification Code',
    detail: 'The verification code does not match this challan.',
  };
}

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
    <section className="mx-auto max-w-lg rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
      <h1 className="text-2xl font-semibold text-white">Verify Fee Challan</h1>
      <p className="mt-1 text-sm text-slate-400">
        Public verification portal. Enter a challan number and verification code to check status.
      </p>

      <form onSubmit={handleVerify} className="mt-6 space-y-4">
        <div>
          <label htmlFor="verify-challan-no" className="block text-xs font-medium text-slate-300">
            Challan Number
          </label>
          <input
            id="verify-challan-no"
            type="text"
            value={challanNumber}
            onChange={(e) => setChallanNumber(e.target.value)}
            placeholder="e.g. CH-2027S-00040"
            className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            required
          />
        </div>

        <div>
          <label htmlFor="verify-code" className="block text-xs font-medium text-slate-300">
            Verification Code (optional for unpaid/rejected check)
          </label>
          <input
            id="verify-code"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="e.g. T3VPD4EV"
            className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="min-h-11 w-full rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? 'Verifying...' : 'Verify Challan'}
        </button>
      </form>

      <div className="mt-4">
        <ErrorAlert message={error} onRetry={challanNumber.trim() ? runVerify : undefined} />
      </div>

      {result && (
        <div className="mt-5 rounded-lg border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-white">{result.title}</h2>
            <StatusBadge variant={result.variant} label={result.badge} />
          </div>
          <p className="mt-2 text-xs text-slate-300">{result.detail}</p>
        </div>
      )}
    </section>
  );
}
