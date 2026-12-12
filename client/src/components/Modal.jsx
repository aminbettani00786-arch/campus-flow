import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export default function Modal({
  open,
  title,
  description,
  children,
  footer = null,
  onClose,
  maxWidth = 'max-w-lg',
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

  function handleDialogClose() {
    onClose?.();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleDialogClose}
      className={`m-auto w-full ${maxWidth} rounded-xl border border-[#E2E8F0] bg-white p-0 text-[#0F172A] shadow-xl`}
    >
      <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] px-6 py-4">
        <div>
          <h2 id={titleId} className="font-heading text-lg font-semibold text-[#0F172A]">
            {title}
          </h2>
          {description ? <p className="mt-0.5 text-sm text-[#475569]">{description}</p> : null}
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close modal"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#475569] transition hover:bg-[#F1F5F9] hover:text-[#0F172A]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="px-6 py-5">{children}</div>
      {footer ? (
        <div className="flex flex-wrap justify-end gap-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3.5">
          {footer}
        </div>
      ) : null}
    </dialog>
  );
}
