import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ToastContainer from '../components/ToastContainer.jsx';

export default function MainLayout({ children }) {
  const { user, isAuthenticated, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const studentLinks = [
    { to: '/student/dashboard', label: 'Dashboard' },
    { to: '/student/courses', label: 'Courses' },
    { to: '/student/exams', label: 'Exams' },
    { to: '/student/results', label: 'Results' },
    { to: '/student/fees', label: 'Fees' },
  ];

  const adminLinks = [
    { to: '/admin/dashboard', label: 'Dashboard' },
    { to: '/admin/courses', label: 'Courses' },
    { to: '/admin/challans', label: 'Challans' },
    { to: '/admin/exams', label: 'Exams' },
    { to: '/admin/students', label: 'Students' },
  ];

  const roleLinks =
    user?.role === 'admin' ? adminLinks : user?.role === 'student' ? studentLinks : [];

  const navItems = [
    ...roleLinks,
    { to: '/verify-challan', label: 'Verify Challan' },
    ...(!isAuthenticated ? [{ to: '/login', label: 'Sign In' }] : []),
  ];

  const homePath =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user?.role === 'student'
        ? '/student/dashboard'
        : '/login';

  function handleLogout() {
    logout();
    setMenuOpen(false);
    navigate('/login');
  }

  const linkClass = ({ isActive }) =>
    `block rounded-lg px-3 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
      isActive
        ? 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/30'
        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
    }`;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-cyan-400 focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-slate-950"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-900/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to={homePath}
              className="flex items-center gap-2 text-lg font-bold tracking-tight text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500 text-xs font-extrabold text-slate-950">
                CF
              </span>
              <span>CampusFlow</span>
            </Link>
            {user && (
              <span className="hidden rounded-md bg-slate-800 px-2 py-0.5 text-xs font-medium capitalize text-slate-300 sm:inline-block">
                {user.role}
              </span>
            )}
          </div>

          <nav aria-label="Primary" className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-controls="primary-nav-menu"
              aria-label="Toggle navigation menu"
              className="inline-flex items-center justify-center rounded-lg border border-slate-700 p-2 text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-300 md:hidden"
            >
              <svg
                aria-hidden="true"
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                {menuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>

            <ul className="hidden items-center gap-1 md:flex">
              {navItems.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} className={linkClass}>
                    {item.label}
                  </NavLink>
                </li>
              ))}
              {isAuthenticated && (
                <li className="ml-2 flex items-center gap-2 border-l border-slate-800 pl-3">
                  <span className="text-xs text-slate-400">
                    {user.rollNumber || user.name}
                  </span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-300"
                  >
                    Sign Out
                  </button>
                </li>
              )}
            </ul>
          </nav>
        </div>

        {menuOpen && (
          <div id="primary-nav-menu" className="border-t border-slate-800 bg-slate-900 px-4 py-3 md:hidden">
            <ul className="space-y-1">
              {navItems.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={() => setMenuOpen(false)}
                    className={linkClass}
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
              {isAuthenticated && (
                <li className="border-t border-slate-800 pt-2">
                  <div className="mb-2 px-3 text-xs text-slate-400">
                    Signed in as {user.name} ({user.rollNumber})
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full rounded-lg border border-slate-700 px-3 py-2 text-left text-sm font-medium text-slate-200 hover:bg-slate-800"
                  >
                    Sign Out
                  </button>
                </li>
              )}
            </ul>
          </div>
        )}
      </header>

      <main id="main-content" className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {children}
      </main>

      <ToastContainer />
    </div>
  );
}
