const STATUS_STYLES = {
  paid: 'border-emerald-200 bg-emerald-50 text-[#15803D]',
  registered: 'border-emerald-200 bg-emerald-50 text-[#15803D]',
  open: 'border-emerald-200 bg-emerald-50 text-[#15803D]',
  published: 'border-emerald-200 bg-emerald-50 text-[#15803D]',
  genuine: 'border-emerald-200 bg-emerald-50 text-[#15803D]',
  submitted: 'border-emerald-200 bg-emerald-50 text-[#15803D]',
  success: 'border-emerald-200 bg-emerald-50 text-[#15803D]',

  unpaid: 'border-amber-200 bg-amber-50 text-[#92400E]',
  generated: 'border-amber-200 bg-amber-50 text-[#92400E]',
  waitlisted: 'border-amber-200 bg-amber-50 text-[#92400E]',
  revised: 'border-amber-200 bg-amber-50 text-[#92400E]',
  draft: 'border-amber-200 bg-amber-50 text-[#92400E]',
  warning: 'border-amber-200 bg-amber-50 text-[#92400E]',

  rejected: 'border-red-200 bg-red-50 text-[#B91C1C]',
  closed: 'border-red-200 bg-red-50 text-[#B91C1C]',
  clash: 'border-red-200 bg-red-50 text-[#B91C1C]',
  blocked: 'border-red-200 bg-red-50 text-[#B91C1C]',
  invalid: 'border-red-200 bg-red-50 text-[#B91C1C]',
  danger: 'border-red-200 bg-red-50 text-[#B91C1C]',

  info: 'border-blue-200 bg-blue-50 text-[#1D4ED8]',
  in_progress: 'border-blue-200 bg-blue-50 text-[#1D4ED8]',
  navy: 'border-[#CBD5E1] bg-[#EEF2F7] text-[#12355B]',
  neutral: 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]',
  dropped: 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]',
};

const DOT_STYLES = {
  paid: 'bg-[#15803D]',
  registered: 'bg-[#15803D]',
  open: 'bg-[#15803D]',
  published: 'bg-[#15803D]',
  genuine: 'bg-[#15803D]',
  submitted: 'bg-[#15803D]',
  success: 'bg-[#15803D]',

  unpaid: 'bg-[#B45309]',
  generated: 'bg-[#B45309]',
  waitlisted: 'bg-[#B45309]',
  revised: 'bg-[#B45309]',
  draft: 'bg-[#B45309]',
  warning: 'bg-[#B45309]',

  rejected: 'bg-[#B91C1C]',
  closed: 'bg-[#B91C1C]',
  clash: 'bg-[#B91C1C]',
  blocked: 'bg-[#B91C1C]',
  invalid: 'bg-[#B91C1C]',
  danger: 'bg-[#B91C1C]',

  info: 'bg-[#1D4ED8]',
  in_progress: 'bg-[#1D4ED8]',
  navy: 'bg-[#12355B]',
  neutral: 'bg-[#64748B]',
  dropped: 'bg-[#64748B]',
};

export function Badge({
  status,
  variant,
  ok,
  label,
  children,
  dot = true,
  className = '',
}) {
  const key = String(status || variant || (ok === true ? 'success' : ok === false ? 'danger' : 'neutral')).toLowerCase();
  const styleClass = STATUS_STYLES[key] || STATUS_STYLES.neutral;
  const dotClass = DOT_STYLES[key] || DOT_STYLES.neutral;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styleClass} ${className}`}
    >
      {dot ? <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} aria-hidden="true" /> : null}
      {children ?? label ?? status}
    </span>
  );
}

export default Badge;
