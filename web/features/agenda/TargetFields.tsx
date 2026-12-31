import { loadUnits, type Target } from "../../../src/contracts/exercises.ts";
import { Field } from "../../ui/Controls.tsx";
import { numberOrNull } from "../../ui/RecordForm.tsx";
import "./workout.css";

const numbers = [
  ["sets", "Sets", 30],
  ["reps", "Reps", 1000],
  ["seconds", "Hold (s)", 86400],
  ["rest", "Rest (s)", 3600],
  ["load", "Load", 2000],
] as const;

// What an exercise asks for. What was performed is logged elsewhere.
export function TargetFields({
  target,
  change,
}: {
  target: Target;
  change: (target: Target) => void;
}) {
  return (
    <div className="target">
      {numbers.map(([key, label, max]) => (
        <Field key={key} label={label}>
          <input
            type="number"
            inputMode={key === "load" ? "decimal" : "numeric"}
            min={key === "load" ? 0 : 1}
            max={max}
            step={key === "load" ? "any" : 1}
            value={target[key] ?? ""}
            onChange={(e) =>
              change({ ...target, [key]: numberOrNull(e.target.value) })
            }
          />
        </Field>
      ))}
      <Field label="Unit">
        <select
          value={target.unit}
          onChange={(e) =>
            change({ ...target, unit: loadUnits[e.target.selectedIndex] })
          }
        >
          {loadUnits.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </Field>
    </div>
  );
}
