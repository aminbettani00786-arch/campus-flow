import { useEffect } from 'react';
import { Link } from 'react-router-dom';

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
    <section className="mx-auto max-w-md rounded-xl border border-rose-500/40 bg-slate-900/80 p-6 text-center">
      <h1 className="text-2xl font-semibold text-rose-300">Access Denied</h1>
      <p className="mt-2 text-sm text-slate-300">
        Your account role ({currentRole || 'guest'}) does not have permission to open this page
        {requiredRoles.length > 0 ? ` (requires ${requiredRoles.join(' or ')})` : ''}.
      </p>
      <Link
        to={homePath}
        className="mt-5 inline-block rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
      >
        Go to My Dashboard
      </Link>
    </section>
  );
}
