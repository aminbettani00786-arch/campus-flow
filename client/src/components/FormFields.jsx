import { useId } from 'react';

export function Input({
  label,
  id: providedId,
  helperText,
  error,
  required,
  className = '',
  inputClassName = '',
  ...props
}) {
  const autoId = useId();
  const id = providedId || autoId;
  const helperId = helperText ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={className}>
      {label ? (
        <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
          {label}
          {required ? <span className="ml-1 text-[#B91C1C]" aria-hidden="true">*</span> : null}
        </label>
      ) : null}
      <input
        id={id}
        required={required}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        className={`w-full min-h-10 rounded-lg border bg-white px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#64748B] transition-colors focus:border-[#12355B] disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:text-[#64748B] ${
          error ? 'border-[#B91C1C]' : 'border-[#CBD5E1]'
        } ${inputClassName}`}
        {...props}
      />
      {error ? (
        <p id={errorId} role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C]">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="mt-1.5 text-xs text-[#475569]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}

export function Select({
  label,
  id: providedId,
  helperText,
  error,
  required,
  className = '',
  selectClassName = '',
  children,
  ...props
}) {
  const autoId = useId();
  const id = providedId || autoId;
  const helperId = helperText ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={className}>
      {label ? (
        <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
          {label}
          {required ? <span className="ml-1 text-[#B91C1C]" aria-hidden="true">*</span> : null}
        </label>
      ) : null}
      <select
        id={id}
        required={required}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        className={`w-full min-h-10 rounded-lg border bg-white px-3.5 py-2 text-sm text-[#0F172A] transition-colors focus:border-[#12355B] disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:text-[#64748B] ${
          error ? 'border-[#B91C1C]' : 'border-[#CBD5E1]'
        } ${selectClassName}`}
        {...props}
      >
        {children}
      </select>
      {error ? (
        <p id={errorId} role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C]">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="mt-1.5 text-xs text-[#475569]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
