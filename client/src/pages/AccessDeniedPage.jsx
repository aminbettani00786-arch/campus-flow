import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Card from '../components/Card.jsx';

export default function AccessDeniedPage({ requiredRoles = [], currentRole = '' }) {
  useEffect(() => {
    document.title = 'Access Denied | CampusFlow';
  }, []);

  const homePath =
    currentRole === 'admin'
      ? '/admin/dashboard'
      : currentRole === 'student'
        ? '/student/dashboard'
        : '/login';

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Access Denied"
        description="Your current account role does not permit access to this route."
        breadcrumbs={[
          { label: 'CampusFlow', to: homePath },
          { label: 'Access Denied' },
        ]}
      />

      <Card className="mx-auto max-w-lg text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-red-200 bg-red-50 text-[#B91C1C]">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 font-heading text-xl font-bold text-[#0F172A]">
          Authorization Required
        </h2>
        <p className="mt-2 text-sm text-[#475569]">
          Your account role (<strong className="font-semibold text-[#0F172A]">{currentRole || 'guest'}</strong>) does not have permission to open this page
          {requiredRoles.length > 0 ? ` (requires ${requiredRoles.join(' or ')})` : ''}.
        </p>
        <Link
          to={homePath}
          className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#12355B] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0E2A48]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Go to My Dashboard</span>
        </Link>
      </Card>
    </div>
  );
}
