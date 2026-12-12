import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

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
    <section className="mx-auto max-w-md rounded-xl border border-slate-800 bg-slate-900/70 p-6 text-center">
      <h1 className="text-2xl font-semibold text-white">Page Not Found</h1>
      <p className="mt-2 text-sm text-slate-400">
        The CampusFlow route you requested does not exist.
      </p>
      <Link
        to={homePath}
        className="mt-5 inline-block rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
      >
        Return Home
      </Link>
    </section>
  );
}
