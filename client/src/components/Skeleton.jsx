export function SkeletonLine({ className = 'h-4 w-full' }) {
  return <div className={`animate-pulse rounded bg-[#E2E8F0] ${className}`} aria-hidden="true" />;
}

export function CardSkeleton({ count = 3 }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, idx) => (
        <div
          key={idx}
          className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs"
        >
          <SkeletonLine className="h-3 w-24" />
          <SkeletonLine className="h-7 w-16" />
          <SkeletonLine className="h-3 w-32" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div
      className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xs"
      aria-busy="true"
      aria-label="Loading table"
    >
      <SkeletonLine className="h-5 w-48" />
      <div className="space-y-2.5 pt-2">
        {Array.from({ length: rows }, (_, idx) => (
          <SkeletonLine key={idx} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}
