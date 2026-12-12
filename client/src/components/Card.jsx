export function Card({ children, className = '', padding = 'p-5 sm:p-6' }) {
  return (
    <section
      className={`rounded-xl border border-[#E2E8F0] bg-white shadow-xs ${padding} ${className}`}
    >
      {children}
    </section>
  );
}

export function CardHeader({ children, className = '', actions = null }) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 ${className}`}>
      <div>{children}</div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function CardTitle({ children, className = '', as: Tag = 'h2' }) {
  return (
    <Tag className={`font-heading text-lg font-semibold tracking-tight text-[#0F172A] ${className}`}>
      {children}
    </Tag>
  );
}

export function CardDescription({ children, className = '' }) {
  return <p className={`mt-1 text-sm text-[#475569] ${className}`}>{children}</p>;
}

export default Card;
