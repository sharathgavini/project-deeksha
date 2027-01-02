import { useState, type ReactNode } from "react";

/** The first rows of a long list, and the rest when asked for. */
export function Short({
  rows,
  size = 8,
}: {
  rows: ReactNode[];
  size?: number;
}) {
  const [all, show] = useState(false);
  // One row more costs no more room than the button.
  const cut = !all && rows.length > size + 1;
  return (
    <>
      {cut ? rows.slice(0, size) : rows}
      {cut && (
        <button type="button" className="showAll" onClick={() => show(true)}>
          Show all {rows.length}
        </button>
      )}
    </>
  );
}
