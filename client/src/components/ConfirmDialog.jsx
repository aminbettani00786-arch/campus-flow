import { useEffect, useId, useRef } from 'react';
import { AlertTriangle, HelpCircle } from 'lucide-react';

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = true,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleClose() {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const choice = dialog.returnValue;
    dialog.returnValue = '';
    if (choice === 'confirm') {
      onConfirm?.();
    } else {
      onCancel?.();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleClose}
      className="m-auto w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-6 text-[#0F172A] shadow-xl"
    >
      <div className="flex items-start gap-3.5">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${
            destructive
              ? 'border-red-200 bg-red-50 text-[#B91C1C]'
              : 'border-[#D5E0EC] bg-[#EEF2F7] text-[#12355B]'
          }`}
          aria-hidden="true"
        >
          {destructive ? <AlertTriangle className="h-5 w-5" /> : <HelpCircle className="h-5 w-5" />}
        </div>
        <div className="min-w-0">
          <h2 id={titleId} className="font-heading text-lg font-semibold text-[#0F172A]">
            {title}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">{message}</p>
        </div>
      </div>

      <form method="dialog" className="mt-6 flex justify-end gap-2.5">
        <button
          type="submit"
          value="cancel"
          autoFocus
          className="min-h-10 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-semibold text-[#0F172A] transition hover:bg-[#F8FAFC]"
        >
          {cancelLabel}
        </button>
        <button
          type="submit"
          value="confirm"
          className={`min-h-10 rounded-lg px-4 py-2 text-sm font-semibold text-white transition ${
            destructive
              ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
              : 'bg-[#12355B] hover:bg-[#0E2A48]'
          }`}
        >
          {confirmLabel}
        </button>
      </form>
    </dialog>
  );
}
