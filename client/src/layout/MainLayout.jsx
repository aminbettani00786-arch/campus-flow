import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ToastContainer from '../components/ToastContainer.jsx';

const ROUTE_TITLES = {
  '/login': 'Sign In | CampusFlow',
  '/verify-challan': 'Verify Challan | CampusFlow',
  '/student/dashboard': 'Student Dashboard | CampusFlow',
  '/student/courses': 'Courses & Registration | CampusFlow',
  '/student/exams': 'Exams & Quizzes | CampusFlow',
  '/student/results': 'Results & CGPA | CampusFlow',
  '/student/fees': 'Fee Challan | CampusFlow',
  '/admin/dashboard': 'Admin Dashboard | CampusFlow',
  '/admin/courses': 'Manage Courses | CampusFlow',
  '/admin/challans': 'Challan Management | CampusFlow',
  '/admin/reports': 'Registration Window & Reports | CampusFlow',
  '/admin/exams': 'Manage Exams & Date Sheet | CampusFlow',
  '/admin/results': 'Publish Results | CampusFlow',
  '/admin/students': 'Students Directory | CampusFlow',
};

export default function MainLayout({ children }) {
  const { user, isAuthenticated, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    document.title = ROUTE_TITLES[location.pathname] || 'CampusFlow — University Academic & Exam Portal';
    setMenuOpen(false);
  }, [location.pathname]);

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
    { to: '/admin/reports', label: 'Reports' },
    { to: '/admin/exams', label: 'Exams' },
    { to: '/admin/results', label: 'Results' },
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
    `flex min-h-10 items-center rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition ${
      isActive
        ? 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/30'
        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-cyan-400 focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-slate-950"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-900/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to={homePath}
              className="flex min-h-10 items-center gap-2 text-lg font-bold tracking-tight text-white"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-500 text-xs font-extrabold text-slate-950">
                CF
              </span>
              <span className="truncate">CampusFlow</span>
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
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-700 p-2 text-slate-200 hover:bg-slate-800 lg:hidden"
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

            <ul className="hidden items-center gap-1 lg:flex">
              {navItems.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} className={linkClass}>
                    {item.label}
                  </NavLink>
                </li>
              ))}
              {isAuthenticated && (
                <li className="ml-2 flex items-center gap-2 border-l border-slate-800 pl-3">
                  <span className="text-xs text-slate-400">{user.rollNumber || user.name}</span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="min-h-10 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  >
                    Sign Out
                  </button>
                </li>
              )}
            </ul>
          </nav>
        </div>

        {menuOpen && (
          <div id="primary-nav-menu" className="border-t border-slate-800 bg-slate-900 px-4 py-3 lg:hidden">
            <ul className="space-y-1.5">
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
                    className="min-h-11 w-full rounded-lg border border-slate-700 px-3 py-2 text-left text-sm font-medium text-slate-200 hover:bg-slate-800"
                  >
                    Sign Out
                  </button>
                </li>
              )}
            </ul>
          </div>
        )}
      </header>

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>

      <footer className="border-t border-slate-800/80 bg-slate-900/50">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-4 py-5 text-xs text-slate-400 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-200">CampusFlow</span>
            <span>· University Academic &amp; Examination Portal</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/verify-challan" className="hover:text-cyan-300">
              Verify Fee Challan
            </Link>
            <span>Spring 2027</span>
          </div>
        </div>
      </footer>

      <ToastContainer />
    </div>
  );
}
