import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ClipboardCheck,
  Eye,
  EyeOff,
  GraduationCap,
  LogIn,
  Scale,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Button from '../components/Button.jsx';
import Alert from '../components/Alert.jsx';
import { Input } from '../components/FormFields.jsx';

export default function LoginPage() {
  const { login, isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('FA24-BCS-001');
  const [password, setPassword] = useState('Student@123');
  const [showPassword, setShowPassword] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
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
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Portal Sign In"
        description="Sign in with your university roll number or institutional email address."
      />

      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-sm md:grid md:grid-cols-12">
        <div className="flex flex-col justify-between bg-[#12355B] p-6 text-white sm:p-8 md:col-span-5">
          <div>
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#C9A227]/60 bg-[#0E2A48]">
              <Shield className="h-6 w-6 text-[#C9A227]" aria-hidden="true" />
            </div>

            <h2 className="mt-5 font-heading text-2xl font-bold leading-snug text-white">
              CampusFlow University Portal
            </h2>
            <p className="mt-2 text-sm text-[#CBD5E1]">
              Official gateway for course enrollment, tuition clearance, examination date sheets, and transcripts.
            </p>

            <ul className="mt-8 space-y-4 text-sm">
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[#C9A227]">
                  <Scale className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-semibold text-white">Fair seat allocation</p>
                  <p className="text-xs text-[#CBD5E1]">
                    Transactional capacity enforcement with automated waitlist promotion.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[#C9A227]">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-semibold text-white">Verified fee challans</p>
                  <p className="text-xs text-[#CBD5E1]">
                    Instant payment confirmation with cryptographic verification codes.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[#C9A227]">
                  <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-semibold text-white">Secure online exams</p>
                  <p className="text-xs text-[#CBD5E1]">
                    Clash-checked date sheets and timed autosaving online assessments.
                  </p>
                </div>
              </li>
            </ul>
          </div>

          <div className="mt-8 border-t border-white/15 pt-4 text-xs text-[#CBD5E1]">
            Academic Registry &amp; Examination Control
          </div>
        </div>

        <div className="p-6 sm:p-8 md:col-span-7">
          <h2 className="font-heading text-xl font-bold text-[#0F172A]">Sign in to your account</h2>
          <p className="mt-1 text-sm text-[#475569]">
            Enter your credentials to access your Student or Admin workspace.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Input
              id="login-identifier"
              label="Roll Number or Email"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g. FA24-BCS-001"
              required
            />

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
                Password <span className="ml-0.5 text-[#B91C1C]" aria-hidden="true">*</span>
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full min-h-10 rounded-lg border border-[#CBD5E1] bg-white py-2 pr-11 pl-3.5 text-sm text-[#0F172A] placeholder:text-[#64748B] transition-colors focus:border-[#12355B]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-[#475569] transition hover:text-[#12355B]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {error ? (
              <Alert
                variant="error"
                title="Sign in failed"
                message={error}
              />
            ) : null}

            <Button
              type="submit"
              loading={submitting}
              icon={LogIn}
              className="w-full"
              size="lg"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-4 text-xs text-[#475569]">
            <span>Public fee receipt verification is available without login.</span>
            <Link
              to="/verify-challan"
              className="inline-flex items-center gap-1 font-semibold text-[#12355B] hover:underline"
            >
              Verify Challan
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
            <button
              type="button"
              onClick={() => setDemoOpen((o) => !o)}
              aria-expanded={demoOpen}
              className="flex min-h-10 w-full items-center justify-between px-4 py-2.5 text-left text-xs font-semibold text-[#12355B]"
            >
              <span>Demo accounts</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${demoOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {demoOpen && (
              <div className="border-t border-[#E2E8F0] px-4 py-3">
                <p className="mb-2.5 text-xs text-[#475569]">
                  Click a chip below to populate the sign-in form:
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fillDemo('FA24-BCS-001', 'Student@123')}
                    className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#12355B] transition hover:border-[#12355B] hover:bg-[#EEF2F7]"
                  >
                    <GraduationCap className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>FA24-BCS-001 (Student)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fillDemo('ADMIN-001', 'Admin@123')}
                    className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#12355B] transition hover:border-[#12355B] hover:bg-[#EEF2F7]"
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
                    <span>ADMIN-001 (Admin)</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
