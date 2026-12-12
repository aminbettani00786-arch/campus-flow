import { NavLink } from 'react-router-dom';
import { GraduationCap, LogOut, ShieldCheck, X } from 'lucide-react';
import { ADMIN_NAV_GROUPS, STUDENT_NAV_GROUPS } from './navConfig.js';

function SidebarContent({ user, onLogout, onNavigate, onCloseMobile }) {
  const groups = user?.role === 'admin' ? ADMIN_NAV_GROUPS : STUDENT_NAV_GROUPS;
  const isAdmin = user?.role === 'admin';

  const linkClass = ({ isActive }) =>
    `group flex min-h-10 items-center gap-3 rounded-r-lg border-l-4 px-3.5 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'border-[#C9A227] bg-[#EEF2F7] font-semibold text-[#12355B]'
        : 'border-transparent text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
    }`;

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] px-4 py-4">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wider ${
              isAdmin
                ? 'border-[#12355B] bg-[#12355B] text-white'
                : 'border-[#CBD5E1] bg-[#EEF2F7] text-[#12355B]'
            }`}
          >
            {isAdmin ? (
              <ShieldCheck className="h-3.5 w-3.5 text-[#C9A227]" aria-hidden="true" />
            ) : (
              <GraduationCap className="h-3.5 w-3.5 text-[#12355B]" aria-hidden="true" />
            )}
            {isAdmin ? 'Admin' : 'Student'}
          </span>
        </div>

        {onCloseMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation drawer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#475569] transition hover:bg-[#F1F5F9] hover:text-[#0F172A] lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <nav aria-label="Portal Navigation" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {groups.map((group) => (
          <div key={group.heading}>
            <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              {group.heading}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      onClick={onNavigate}
                      className={linkClass}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#E2E8F0] p-3">
        <div className="mb-2.5 rounded-lg bg-[#F8FAFC] px-3 py-2 text-xs lg:hidden">
          <p className="truncate font-semibold text-[#0F172A]">{user?.name}</p>
          <p className="truncate text-[#475569]">{user?.rollNumber || user?.email}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="flex min-h-10 w-full items-center gap-3 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm font-semibold text-[#B91C1C] transition hover:border-red-200 hover:bg-red-50"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}

export default function Sidebar({ user, mobileOpen, onCloseMobile, onLogout }) {
  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-[#E2E8F0] bg-white lg:block">
        <div className="sticky top-16 h-[calc(100vh-4rem)]">
          <SidebarContent user={user} onLogout={onLogout} />
        </div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation backdrop"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[1px]"
          />
          <aside
            id="mobile-sidebar-drawer"
            className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[#E2E8F0] bg-white shadow-2xl"
          >
            <SidebarContent
              user={user}
              onLogout={onLogout}
              onNavigate={onCloseMobile}
              onCloseMobile={onCloseMobile}
            />
          </aside>
        </div>
      ) : null}
    </>
  );
}
