export default function ProgressBar({
  value = 0,
  max = 100,
  label,
  hint,
  tone = 'navy',
  className = '',
}) {
  const safeMax = max > 0 ? max : 100;
  const pct = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));

  const fills = {
    navy: 'bg-[#12355B]',
    success: 'bg-[#15803D]',
    warning: 'bg-[#B45309]',
    danger: 'bg-[#B91C1C]',
    info: 'bg-[#1D4ED8]',
  };

  return (
    <div className={className}>
      {(label || hint) && (
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
          {label ? <span className="font-medium text-[#0F172A]">{label}</span> : <span />}
          {hint ? <span className="font-medium text-[#475569]">{hint}</span> : null}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={Math.min(safeMax, Math.max(0, Number(value) || 0))}
        aria-label={label || 'Progress'}
        className="h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]"
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${fills[tone] || fills.navy}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
