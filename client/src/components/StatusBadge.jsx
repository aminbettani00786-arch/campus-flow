import Badge from './Badge.jsx';

export default function StatusBadge({ ok, variant, status, label, children, dot = true, className = '' }) {
  return (
    <Badge
      ok={ok}
      variant={variant}
      status={status}
      label={label}
      dot={dot}
      className={className}
    >
      {children}
    </Badge>
  );
}
