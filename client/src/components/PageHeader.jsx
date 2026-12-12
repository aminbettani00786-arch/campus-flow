import { ChevronRight } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getBreadcrumbsForPath } from '../layout/navConfig.js';

export default function PageHeader({
  title,
  description,
  actions = null,
  breadcrumbs,
  className = '',
}) {
  const location = useLocation();
  const { user } = useAuth();

  const resolvedBreadcrumbs =
    breadcrumbs && breadcrumbs.length > 0
      ? breadcrumbs
      : getBreadcrumbsForPath(location.pathname, user?.role);

  return (
    <header className={`border-b border-[#E2E8F0] pb-5 ${className}`}>
      {resolvedBreadcrumbs && resolvedBreadcrumbs.length > 0 && (
        <nav
          aria-label="Breadcrumb"
          className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-[#475569]"
        >
          {resolvedBreadcrumbs.map((crumb, idx) => {
            const isLast = idx === resolvedBreadcrumbs.length - 1;
            return (
              <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5">
                {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8]" aria-hidden="true" />}
                {crumb.to && !isLast ? (
                  <Link
                    to={crumb.to}
                    className="font-medium text-[#475569] transition hover:text-[#12355B] hover:underline"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className={isLast ? 'font-semibold text-[#12355B]' : 'text-[#475569]'}>
                    {crumb.label}
                  </span>
                )}
              </span>
            );
          })}
        </nav>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
            {title}
          </h1>
          {description && (
            <p className="mt-1.5 max-w-2xl text-sm text-[#475569]">{description}</p>
          )}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
      </div>
    </header>
  );
}
