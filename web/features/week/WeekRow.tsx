import type { Item } from "../../../src/contracts/plan.ts";
import { endTime } from "../planner/schedule.ts";
import { Swap } from "./Swap.tsx";

// One block of the week, with what can be done to it once it is pressed.
export function WeekRow({
  item,
  mark,
  contents,
  chosen,
  press,
  others,
  swapWith,
  leaveOut,
  open,
}: {
  item: Item;
  // New, Moved, Interview or a state other than Pending.
  mark: string;
  // Titles of the routine and topics in it.
  contents: string[];
  // Left out for a row that opens instead of unfolding.
  chosen?: boolean;
  press: () => void;
  // Blocks it can change places with.
  others: Item[];
  swapWith: (id: string) => void;
  // Only for a block that is not saved yet.
  leaveOut?: () => void;
  open: () => void;
}) {
  return (
    <div
      className={
        "weekRow" + (mark === "New" || mark === "Moved" ? " draft" : "")
      }
    >
      <button className="weekItem" aria-expanded={chosen} onClick={press}>
        <time>
          {item.time || "Anytime"}
          {item.time && item.timing && !item.timing.optional && (
            <span>–{endTime(item.time, item.timing.minutes)}</span>
          )}
        </time>
        <span>
          {item.title}
          {(mark || contents.length > 0) && (
            <small>
              {mark && <b>{mark}</b>}
              {mark && contents.length > 0 && " · "}
              {contents.join(" · ")}
            </small>
          )}
        </span>
      </button>
      {chosen && (
        <div className="weekActions">
          {others.length > 0 && (
            <Swap item={item} others={others} swapWith={swapWith} />
          )}
          {leaveOut ? (
            <button onClick={leaveOut}>Leave out</button>
          ) : (
            <button onClick={open}>Details</button>
          )}
        </div>
      )}
    </div>
  );
}
