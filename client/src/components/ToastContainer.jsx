import { useToast } from '../context/ToastContext.jsx';

export default function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  const tone = {
    success: 'border-emerald-500/50 bg-slate-900 text-emerald-200',
    error: 'border-rose-500/50 bg-slate-900 text-rose-200',
    info: 'border-cyan-500/50 bg-slate-900 text-cyan-200',
  };

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col gap-2 sm:inset-x-auto sm:right-4 sm:w-full sm:max-w-sm"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.type === 'error' ? 'alert' : 'status'}
          className={`pointer-events-auto flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg ${tone[t.type] || tone.info}`}
        >
          <span>{t.message}</span>
          <button
            type="button"
            onClick={() => removeToast(t.id)}
            aria-label="Dismiss notification"
            className="shrink-0 rounded px-1.5 text-xs text-slate-400 hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-cyan-300"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
