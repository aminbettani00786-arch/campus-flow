export default function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = 'navy',
  className = '',
}) {
  const iconTones = {
    navy: 'bg-[#EEF2F7] text-[#12355B] border-[#D5E0EC]',
    success: 'bg-emerald-50 text-[#15803D] border-emerald-200',
    warning: 'bg-amber-50 text-[#B45309] border-amber-200',
    danger: 'bg-red-50 text-[#B91C1C] border-red-200',
    info: 'bg-blue-50 text-[#1D4ED8] border-blue-200',
  };

  return (
    <div
      className={`rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#475569]">{label}</p>
          <p className="mt-2 font-heading text-2xl font-bold tracking-tight text-[#0F172A]">
            {value}
          </p>
        </div>
        {Icon ? (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${iconTones[tone] || iconTones.navy}`}
            aria-hidden="true"
          >
            <Icon className="h-5 w-5" />
          </div>
        ) : null}
      </div>
      {hint ? <p className="mt-2 text-xs text-[#475569]">{hint}</p> : null}
    </div>
  );
}
