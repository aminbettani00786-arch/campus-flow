import { Loader2 } from 'lucide-react';

export default function Spinner({ size = 'md', className = '', label = 'Loading' }) {
  const sizes = {
    xs: 'h-3.5 w-3.5',
    sm: 'h-4 w-4',
    md: 'h-5 w-5',
    lg: 'h-7 w-7',
  };

  return (
    <span className={`inline-flex items-center gap-2 ${className}`} role="status" aria-label={label}>
      <Loader2 className={`animate-spin ${sizes[size] || sizes.md}`} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
