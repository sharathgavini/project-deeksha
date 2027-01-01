import type { PlanStep } from "../../../src/contracts/routines.ts";
import { plural } from "../../shared/plural.ts";
import { areaOf, areasOf, minutesOf, type Area } from "./areas.ts";
import "./areaPick.css";

// Which areas of a Rehab routine go into this block. Undefined is all of them.
export function AreaPick({
  steps,
  chosen,
  change,
}: {
  steps: PlanStep[];
  chosen?: Area[];
  change: (areas: Area[]) => void;
}) {
  const all = areasOf(steps);
  if (!all.length) return null;
  const on = chosen ?? all.map(([area]) => area);
  const kept = steps.filter((s) => on.includes(areaOf(s)));
  return (
    <div className="areaPick" role="group" aria-label="Body areas">
      <span>Body areas</span>
      <div>
        {all.map(([area, count]) => {
          const pressed = on.includes(area);
          return (
            <button
              type="button"
              key={area}
              aria-pressed={pressed}
              // The last one stays on.
              aria-disabled={pressed && on.length === 1}
              aria-label={`${area}, ${plural(count, "exercise")}`}
              onClick={() => {
                if (!pressed) change([...on, area]);
                else if (on.length > 1) change(on.filter((a) => a !== area));
              }}
            >
              {area} <span>{count}</span>
            </button>
          );
        })}
      </div>
      <small role="status">
        {plural(kept.length, "exercise")} · about {minutesOf(kept)} min
        {on.length === 1 && " · One area stays on"}
      </small>
    </div>
  );
}
