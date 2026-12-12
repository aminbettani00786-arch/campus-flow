import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useToast } from '../context/ToastContext.jsx';

export default function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  const tone = {
    success: {
      border: 'border-l-4 border-l-[#15803D] border-[#E2E8F0]',
      icon: 'text-[#15803D]',
      Icon: CheckCircle2,
    },
    error: {
      border: 'border-l-4 border-l-[#B91C1C] border-[#E2E8F0]',
      icon: 'text-[#B91C1C]',
      Icon: AlertCircle,
    },
    info: {
      border: 'border-l-4 border-l-[#1D4ED8] border-[#E2E8F0]',
      icon: 'text-[#1D4ED8]',
      Icon: Info,
    },
  };

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col gap-2 sm:inset-x-auto sm:right-4 sm:w-full sm:max-w-sm"
    >
      {toasts.map((t) => {
        const cfg = tone[t.type] || tone.info;
        const { Icon } = cfg;
        return (
          <div
            key={t.id}
            role={t.type === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-start justify-between gap-3 rounded-lg border bg-white px-4 py-3 text-sm text-[#0F172A] shadow-lg ${cfg.border}`}
          >
            <div className="flex items-start gap-2.5">
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${cfg.icon}`} aria-hidden="true" />
              <span>{t.message}</span>
            </div>
            <button
              type="button"
              onClick={() => removeToast(t.id)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded p-1 text-[#475569] transition hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
