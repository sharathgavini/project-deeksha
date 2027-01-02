import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Status, Turning } from "../shared/history.ts";

// Part of a screen that needs rows from the server. With `keep` it also shows
// before they are here, next to how far they are.
export function Loaded({
  state,
  retry,
  outdated = false,
  keep = false,
  failed = outdated ? "This may be out of date." : "Could not load this.",
  children,
}: Status & {
  keep?: boolean;
  failed?: string;
  children?: ReactNode;
}) {
  return (
    <>
      {state === "loading" && <p role="status">Loading…</p>}
      {(state === "failed" || outdated) && (
        <div role="alert">
          {failed}{" "}
          <button type="button" onClick={retry}>
            Retry
          </button>
        </div>
      )}
      {(keep || state === "ready") && children}
    </>
  );
}

// The way to older rows and back. The focus stays here when the button that
// was pressed goes.
export function Turns({
  what,
  earlier,
  later,
  children,
}: Turning & {
  what: string;
  // What is shown now. The ways to turn are then arrows beside it.
  children?: ReactNode;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const [turned, turn] = useState(false);
  useEffect(() => {
    if (turned && document.activeElement === document.body)
      bar.current?.querySelector("button")?.focus();
  });
  if (!earlier && !later && !children) return null;
  const button = (name: string, go: () => void) => (
    <button
      aria-label={children ? name + " " + what : undefined}
      onClick={() => {
        turn(true);
        go();
      }}
    >
      {children ? (name === "Earlier" ? "‹" : "›") : name + " " + what}
    </button>
  );
  return (
    <div className={children ? "turns around" : "turns"} ref={bar}>
      {earlier && button("Earlier", earlier)}
      {children}
      {later && button("Later", later)}
    </div>
  );
}
