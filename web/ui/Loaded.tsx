import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Status, Turning } from "../shared/history.ts";

// Part of a screen that needs rows from the server. With `keep` it also shows
// before they are here, next to how far they are.
export function Loaded({
  state,
  retry,
  outdated = false,
  keep = false,
  loading = "Loading…",
  failed = outdated
    ? "Could not load the latest changes. This may be out of date."
    : "Could not load this.",
  children,
}: Status & {
  keep?: boolean;
  loading?: string;
  failed?: string;
  children?: ReactNode;
}) {
  return (
    <>
      {state === "loading" && <p role="status">{loading}</p>}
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
export function Turns({ what, earlier, later }: Turning & { what: string }) {
  const bar = useRef<HTMLDivElement>(null);
  const [turned, turn] = useState(false);
  useEffect(() => {
    if (turned && document.activeElement === document.body)
      bar.current?.querySelector("button")?.focus();
  });
  if (!earlier && !later) return null;
  const button = (name: string, go: () => void) => (
    <button
      onClick={() => {
        turn(true);
        go();
      }}
    >
      {name} {what}
    </button>
  );
  return (
    <div className="turns" ref={bar}>
      {earlier && button("Earlier", earlier)}
      {later && button("Later", later)}
    </div>
  );
}
