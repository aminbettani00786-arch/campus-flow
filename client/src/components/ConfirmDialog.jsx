import { useEffect, useId, useRef } from 'react';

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
      className="m-auto w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl"
    >
      <h1 id={titleId} className="text-lg font-semibold text-white">
        {title}
      </h1>
      <p className="mt-2 text-sm text-slate-300">{message}</p>
      <form method="dialog" className="mt-6 flex justify-end gap-3">
        <button
          type="submit"
          value="cancel"
          autoFocus
          className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-300"
        >
          {cancelLabel}
        </button>
        <button
          type="submit"
          value="confirm"
          className={`rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-cyan-300 ${
            destructive
              ? 'bg-rose-500 text-white hover:bg-rose-400'
              : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
          }`}
        >
          {confirmLabel}
        </button>
      </form>
    </dialog>
  );
}
