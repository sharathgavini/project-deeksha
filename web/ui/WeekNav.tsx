import type { ReactNode } from "react";
import "./weekNav.css";
export function WeekNav({
  previous,
  next,
  children,
}: {
  previous?: () => void;
  next?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="weekNav">
      <button
        aria-label="Previous week"
        disabled={!previous}
        onClick={previous}
      >
        ‹
      </button>
      {children}
      <button aria-label="Next week" disabled={!next} onClick={next}>
        ›
      </button>
    </div>
  );
}
