import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import ToastContainer from '../components/ToastContainer.jsx';
import TopBar from './TopBar.jsx';
import Sidebar from './Sidebar.jsx';
import { getTitleForPath } from './navConfig.js';

export default function AppShell({ children }) {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    document.title = getTitleForPath(location.pathname);
    setMobileOpen(false);
  }, [location.pathname]);

  const homePath =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user?.role === 'student'
        ? '/student/dashboard'
        : '/login';

  function handleLogout() {
    logout();
    setMobileOpen(false);
    navigate('/login');
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F7FA] text-[#0F172A]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[#12355B] focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <TopBar
        user={user}
        isAuthenticated={isAuthenticated}
        homePath={homePath}
        mobileOpen={mobileOpen}
        onOpenMobileMenu={() => setMobileOpen(true)}
      />

      <div className="mx-auto flex w-full max-w-screen-2xl flex-1">
        {isAuthenticated && user ? (
          <Sidebar
            user={user}
            mobileOpen={mobileOpen}
            onCloseMobile={() => setMobileOpen(false)}
            onLogout={handleLogout}
          />
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          <main
            id="main-content"
            className={`w-full flex-1 px-4 py-6 sm:px-6 lg:px-8 ${
              isAuthenticated ? 'mx-auto max-w-6xl' : 'mx-auto max-w-5xl'
            }`}
          >
            {children}
          </main>

          <footer className="border-t border-[#E2E8F0] bg-white px-4 py-4 text-xs text-[#475569] sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#12355B]" aria-hidden="true" />
                <span className="font-semibold text-[#12355B]">CampusFlow</span>
                <span>— University Academic &amp; Examination Portal</span>
              </div>
              <div className="flex items-center gap-4">
                <Link to="/verify-challan" className="font-medium text-[#12355B] hover:underline">
                  Verify Fee Challan
                </Link>
              </div>
            </div>
          </footer>
        </div>
      </div>

      <ToastContainer />
    </div>
  );
}
