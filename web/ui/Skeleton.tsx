// Lightweight accessible loading placeholder that reserves vertical space to
// avoid layout jumps while lazy screens or server data load.
export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="skeleton" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className={i === 0 ? "skeleton-line wide" : "skeleton-line"}
        />
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}
