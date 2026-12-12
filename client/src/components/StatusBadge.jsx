export default function StatusBadge({ ok, variant, label }) {
  const resolved = variant || (ok ? 'success' : 'danger');
  const styles = {
    success: 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30',
    warning: 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30',
    danger: 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30',
    info: 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/30',
  };
  const dot = {
    success: 'bg-emerald-400',
    warning: 'bg-amber-400',
    danger: 'bg-rose-400',
    info: 'bg-cyan-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${styles[resolved] || styles.info}`}
    >
      <span className={`h-2 w-2 rounded-full ${dot[resolved] || dot.info}`} aria-hidden="true" />
      {label}
    </span>
  );
}
