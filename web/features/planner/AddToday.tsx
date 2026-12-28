import type { Item } from "../../../src/contracts/plan.ts";
import { offToday } from "./schedule.ts";

// The one way to today, wherever an entry is shown.
export function AddToday({
  item,
  busy,
  add,
}: {
  item: Item;
  busy: boolean;
  add: (item: Item) => void;
}) {
  return (
    offToday(item) && (
      <button
        className="toToday"
        aria-label={"Add to today: " + item.title}
        disabled={busy}
        onClick={() => add(item)}
      >
        Add to today
      </button>
    )
  );
}
