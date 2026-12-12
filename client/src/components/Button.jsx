import Spinner from './Spinner.jsx';

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon: Icon,
  type = 'button',
  className = '',
  ...props
}) {
  const variants = {
    primary:
      'bg-[#12355B] text-white border border-[#12355B] hover:bg-[#0E2A48] shadow-xs',
    secondary:
      'bg-white text-[#0F172A] border border-[#CBD5E1] hover:bg-[#F8FAFC] hover:border-[#94A3B8] shadow-xs',
    danger:
      'bg-[#B91C1C] text-white border border-[#B91C1C] hover:bg-[#991B1B] shadow-xs',
    ghost:
      'bg-transparent text-[#475569] border border-transparent hover:bg-[#F1F5F9] hover:text-[#0F172A]',
  };

  const sizes = {
    sm: 'min-h-9 px-3 py-1.5 text-xs gap-1.5 rounded-lg',
    md: 'min-h-10 px-4 py-2 text-sm gap-2 rounded-lg',
    lg: 'min-h-11 px-5 py-2.5 text-sm gap-2 rounded-lg',
  };

  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading ? (
        <Spinner size="sm" label="Working" />
      ) : Icon ? (
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
}
