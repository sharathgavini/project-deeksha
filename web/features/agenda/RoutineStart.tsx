import { useState } from "react";
import type { Rec } from "../../../src/contracts/records.ts";
import { active, children } from "../../shared/records.ts";

// Every saved routine, one tap away. A tap on the chosen one takes it out.
export function RoutineStart({
  records,
  chosen,
  pick,
}: {
  records: Rec[];
  chosen: string;
  pick: (routine?: Rec<"routine">) => void;
}) {
  const [all, showAll] = useState(false);
  const routines = children(records, "routine").filter(active);
  if (!routines.length) return null;
  const few = 4;
  const shown = all ? routines : routines.slice(0, few);
  return (
    <div className="startWith" role="group" aria-label="Add a routine">
      <small>Add a routine</small>
      <div className="chips">
        {shown.map((r) => (
          <button
            key={r.id}
            type="button"
            aria-pressed={chosen === r.id}
            onClick={() => pick(chosen === r.id ? undefined : r)}
          >
            {r.body.title}
          </button>
        ))}
        {routines.length > few && (
          <button
            type="button"
            className="more"
            aria-expanded={all}
            onClick={() => showAll(!all)}
          >
            {all ? "Show fewer" : `${routines.length - few} more`}
          </button>
        )}
      </div>
    </div>
  );
}
