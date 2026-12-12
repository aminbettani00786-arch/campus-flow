import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileQuestion, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Card from '../components/Card.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

export default function NotFoundPage() {
  const { user } = useAuth();

  useEffect(() => {
    document.title = 'Page Not Found | CampusFlow';
  }, []);

  const homePath =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user?.role === 'student'
        ? '/student/dashboard'
        : '/login';

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Page Not Found"
        description="The requested CampusFlow portal page could not be located."
        breadcrumbs={[
          { label: 'CampusFlow', to: homePath },
          { label: '404 Not Found' },
        ]}
      />

      <Card className="border-t-4 border-t-[#C9A227] text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl border border-[#C9A227]/60 bg-[#12355B] text-white shadow-xs">
          <Shield className="h-7 w-7 text-[#C9A227]" aria-hidden="true" />
        </div>

        <div className="mt-4 flex justify-center">
          <StatusBadge status="navy" dot={false} label="HTTP 404 · Route Not Found" />
        </div>

        <h2 className="mt-4 flex items-center justify-center gap-2 font-heading text-2xl font-bold text-[#0F172A]">
          <FileQuestion className="h-6 w-6 text-[#12355B]" aria-hidden="true" />
          <span>CampusFlow Page Unavailable</span>
        </h2>

        <p className="mx-auto mt-2 max-w-md text-sm text-[#475569]">
          The URL you entered does not correspond to an active university portal screen or may have been moved.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to={homePath}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#12355B] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0E2A48]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Return to Portal Home</span>
          </Link>
          <Link
            to="/verify-challan"
            className="inline-flex min-h-10 items-center rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC]"
          >
            Verify Fee Challan
          </Link>
        </div>
      </Card>
    </div>
  );
}
