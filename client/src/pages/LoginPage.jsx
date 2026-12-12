import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function LoginPage() {
  const { login, isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('FA24-BCS-001');
  const [password, setPassword] = useState('Student@123');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(user.role === 'admin' ? '/admin/dashboard' : '/student/dashboard', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const signedInUser = await login(identifier.trim(), password);
      toast.success(`Welcome back, ${signedInUser.name}`);
      if (signedInUser.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else if (signedInUser.role === 'student') {
        navigate('/student/dashboard', { replace: true });
      } else {
        navigate('/verify-challan', { replace: true });
      }
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(demoId, demoPass) {
    setIdentifier(demoId);
    setPassword(demoPass);
    setError('');
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-5">
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6 md:col-span-3">
        <h1 className="text-2xl font-semibold text-white">Sign in to CampusFlow</h1>
        <p className="mt-1 text-sm text-slate-400">
          Use your university roll number or email address.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-identifier" className="block text-xs font-medium text-slate-300">
              Roll Number or Email
            </label>
            <input
              id="login-identifier"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              required
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-medium text-slate-300">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              required
            />
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-11 w-full rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-4 text-xs text-slate-400">
          Need to verify a fee challan publicly?{' '}
          <Link to="/verify-challan" className="inline-flex min-h-8 items-center text-cyan-300 underline hover:text-cyan-200">
            Open Verify Challan
          </Link>
        </p>
      </section>

      <aside className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6 md:col-span-2">
        <h2 className="text-base font-semibold text-white">Demo Accounts</h2>
        <p className="mt-1 text-xs text-slate-400">Tap an account to fill credentials.</p>

        <div className="mt-4 space-y-3 text-xs">
          <button
            type="button"
            onClick={() => fillDemo('FA24-BCS-001', 'Student@123')}
            className="min-h-11 w-full rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 text-left transition hover:border-cyan-500/50"
          >
            <div className="font-semibold text-cyan-300">Student Account</div>
            <div className="mt-1 font-mono text-slate-200">FA24-BCS-001 / Student@123</div>
            <div className="mt-1 text-slate-400">Ayesha Malik · Sem 6 · Fee Paid</div>
          </button>

          <button
            type="button"
            onClick={() => fillDemo('ADMIN-001', 'Admin@123')}
            className="min-h-11 w-full rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 text-left transition hover:border-cyan-500/50"
          >
            <div className="font-semibold text-amber-300">Admin Account</div>
            <div className="mt-1 font-mono text-slate-200">ADMIN-001 / Admin@123</div>
            <div className="mt-1 text-slate-400">Full academic &amp; finance management</div>
          </button>
        </div>
      </aside>
    </div>
  );
}
