import { Link, NavLink } from 'react-router-dom';
import { Menu, Shield, UserCheck } from 'lucide-react';

export default function TopBar({
  user,
  isAuthenticated,
  homePath,
  onOpenMobileMenu,
  mobileOpen,
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white shadow-2xs">
      <div className="mx-auto flex h-16 max-w-screen-2xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {isAuthenticated ? (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-expanded={mobileOpen}
              aria-controls="mobile-sidebar-drawer"
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#0F172A] transition hover:bg-[#F8FAFC] lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : null}

          <Link to={homePath} className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#C9A227]/60 bg-[#12355B] text-white shadow-2xs">
              <Shield className="h-5 w-5 text-[#C9A227]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="block truncate font-heading text-lg font-bold leading-tight tracking-tight text-[#12355B]">
                CampusFlow
              </span>
              <span className="hidden text-[11px] font-medium uppercase tracking-wider text-[#475569] sm:block">
                University Academic Portal
              </span>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          {isAuthenticated && user ? (
            <div className="flex items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#12355B] text-white">
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <div className="min-w-0 text-right sm:text-left">
                <p className="truncate text-xs font-semibold text-[#0F172A] sm:text-sm">
                  {user.name}
                </p>
                <p className="truncate text-[11px] font-medium text-[#475569]">
                  {user.rollNumber || user.email}
                </p>
              </div>
            </div>
          ) : (
            <nav aria-label="Public links" className="flex items-center gap-2">
              <NavLink
                to="/verify-challan"
                className={({ isActive }) =>
                  `min-h-10 inline-flex items-center rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-[#EEF2F7] text-[#12355B]'
                      : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                  }`
                }
              >
                Verify Challan
              </NavLink>
              <NavLink
                to="/login"
                className={({ isActive }) =>
                  `min-h-10 inline-flex items-center rounded-lg px-4 py-2 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-[#12355B] text-white'
                      : 'border border-[#CBD5E1] bg-white text-[#12355B] hover:bg-[#F8FAFC]'
                  }`
                }
              >
                Sign In
              </NavLink>
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}
