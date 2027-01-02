import type { Item } from "../../../src/contracts/plan.ts";
import { plural } from "../../shared/plural.ts";
import { useTapped } from "../../shared/saving.ts";

// What Confirm week would save. A swap whose blocks changed elsewhere has to be
// answered first.
export function WeekSave({
  waiting,
  canSwapAgain,
  swapAgain,
  keep,
  counts,
  note,
  busy,
  error,
  confirm,
  discard,
}: {
  waiting: Item[][];
  canSwapAgain: (item: Item) => boolean;
  swapAgain: (one: string, two: string) => void;
  keep: (id: string) => void;
  counts: [number, string][];
  note: string;
  busy: boolean;
  error: string;
  confirm: () => void;
  discard: () => void;
}) {
  const [tapped, tap] = useTapped(busy);
  const count = counts.reduce((sum, [n]) => sum + n, 0);
  // No bar while there is nothing to answer, save or read.
  if (!count && !waiting.length && !error)
    return (
      <p role="status" className={note ? "weekNote" : "sr-only"}>
        {note || "No changes to confirm."}
      </p>
    );
  return (
    <div className="weekSave">
      {waiting.length > 0
        ? waiting.map((group) => {
            const [one, two] = group;
            const again =
              group.length === 2 &&
              group.every(canSwapAgain) &&
              (one.date !== two.date || one.time !== two.time);
            return (
              <div key={one.id} role="alert" className="weekHeld">
                <p>
                  Conflict. {group.map((i) => i.title).join(" or ")} changed
                  after you swapped them, so{" "}
                  {group.length === 2 ? "neither has" : "none of them have"}{" "}
                  moved.
                </p>
                {again && (
                  <button
                    disabled={busy}
                    onClick={() => swapAgain(one.id, two.id)}
                  >
                    Swap again
                  </button>
                )}
                <button disabled={busy} onClick={() => keep(one.id)}>
                  Keep as they are
                </button>
              </div>
            );
          })
        : error && <p role="alert">{error}</p>}
      <span role="status">
        {count
          ? counts
              .map(([n, word]) => n && plural(n, word))
              .filter(Boolean)
              .join(", ") + ". Not saved yet."
          : waiting.length
            ? "Answer the conflict first."
            : note}
      </span>
      <div>
        <button
          className="primary"
          disabled={busy || !count || waiting.length > 0}
          aria-busy={tapped === "confirm"}
          onClick={() => {
            tap("confirm");
            confirm();
          }}
        >
          {tapped === "confirm" ? "Saving…" : "Confirm week"}
        </button>
        {(count > 0 || waiting.length > 0) && (
          <button disabled={busy} onClick={discard}>
            Discard
          </button>
        )}
      </div>
    </div>
  );
}
