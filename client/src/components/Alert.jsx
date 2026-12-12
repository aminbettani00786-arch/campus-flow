import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import Button from './Button.jsx';

const TONES = {
  info: {
    box: 'border-blue-200 bg-blue-50 text-[#1E3A8A]',
    iconColor: 'text-[#1D4ED8]',
    Icon: Info,
    role: 'status',
  },
  warning: {
    box: 'border-amber-200 bg-amber-50 text-[#78350F]',
    iconColor: 'text-[#B45309]',
    Icon: AlertTriangle,
    role: 'status',
  },
  error: {
    box: 'border-red-200 bg-red-50 text-[#7F1D1D]',
    iconColor: 'text-[#B91C1C]',
    Icon: AlertCircle,
    role: 'alert',
  },
  success: {
    box: 'border-emerald-200 bg-emerald-50 text-[#14532D]',
    iconColor: 'text-[#15803D]',
    Icon: CheckCircle2,
    role: 'status',
  },
};

export default function Alert({
  variant = 'info',
  title,
  message,
  children,
  onRetry,
  action = null,
  className = '',
}) {
  const cfg = TONES[variant] || TONES.info;
  const { Icon } = cfg;

  if (!message && !children && !title) return null;

  return (
    <div
      role={cfg.role}
      className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border px-4 py-3.5 text-sm ${cfg.box} ${className}`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${cfg.iconColor}`} aria-hidden="true" />
        <div className="min-w-0">
          {title ? <p className="font-semibold">{title}</p> : null}
          {message ? <p className={title ? 'mt-0.5 text-xs opacity-90' : ''}>{message}</p> : null}
          {children ? <div className={title ? 'mt-1' : ''}>{children}</div> : null}
        </div>
      </div>

      {action ? (
        <div className="shrink-0">{action}</div>
      ) : onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}
