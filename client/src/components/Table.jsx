import Button from './Button.jsx';

export function Table({ children, className = '' }) {
  return (
    <div className={`overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xs ${className}`}>
      <div className="overflow-x-auto">
        <table className="min-w-full border-collapse text-left text-sm">{children}</table>
      </div>
    </div>
  );
}

export function TableHead({ children, className = '' }) {
  return (
    <thead className={`sticky top-0 z-10 border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-[#475569] ${className}`}>
      {children}
    </thead>
  );
}

export function TableBody({ children, className = '' }) {
  return <tbody className={`divide-y divide-[#E2E8F0] bg-white ${className}`}>{children}</tbody>;
}

export function TableRow({ children, className = '' }) {
  return <tr className={`transition-colors hover:bg-[#F8FAFC] ${className}`}>{children}</tr>;
}

export function TableHeaderCell({ children, className = '', scope = 'col' }) {
  return (
    <th scope={scope} className={`whitespace-nowrap px-4 py-3 font-semibold ${className}`}>
      {children}
    </th>
  );
}

export function TableCell({ children, className = '' }) {
  return <td className={`px-4 py-3 text-[#0F172A] ${className}`}>{children}</td>;
}

export function TablePagination({ page = 1, totalPages = 1, total = 0, label = 'records', onPageChange }) {
  if (!onPageChange) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs text-[#475569]">
      <span>
        Showing page <strong className="font-semibold text-[#0F172A]">{page}</strong> of{' '}
        <strong className="font-semibold text-[#0F172A]">{Math.max(1, totalPages)}</strong> ({total}{' '}
        {label})
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          Previous
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

export default Table;
