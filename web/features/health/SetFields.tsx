import { loadUnits, type SetLog } from "../../../src/contracts/exercises.ts";
import type { Bodies } from "../../../src/contracts/records.ts";
import { shortDate } from "../../shared/dates.ts";
import type { Status } from "../../shared/history.ts";
import { Field } from "../../ui/Controls.tsx";
import { Loaded } from "../../ui/Loaded.tsx";
import { numberOrNull } from "../../ui/RecordForm.tsx";
import { Score } from "./Score.tsx";
import { changeText, sessionText, type Planned } from "./sessions.ts";
import "./training.css";

// Sets as they are typed. Blank stays blank until something is entered.
type SetRow = {
  key: string;
  reps: string;
  load: string;
  seconds: string;
};
const row = (s?: Partial<SetLog>): SetRow => ({
  key: crypto.randomUUID(),
  reps: String(s?.reps ?? ""),
  load: String(s?.load ?? ""),
  seconds: String(s?.seconds ?? ""),
});
export const setRows = (saved: SetLog[] | undefined, plan: Planned | null) =>
  saved?.length
    ? saved.map(row)
    : Array.from({ length: plan?.sets ?? 1 }, () => row());
export const setsFrom = (rows: SetRow[], unit: SetLog["unit"]): SetLog[] =>
  rows
    .map((r) => ({
      reps: numberOrNull(r.reps),
      load: numberOrNull(r.load),
      unit,
      seconds: numberOrNull(r.seconds),
    }))
    .filter((s) => s.reps !== null || s.load !== null || s.seconds !== null);

export function SetFields({
  rows,
  change,
  unit,
  pickUnit,
  plan,
  last,
  looking,
  discomfort,
}: {
  rows: SetRow[];
  change: (rows: SetRow[]) => void;
  unit: SetLog["unit"];
  pickUnit: (unit: SetLog["unit"]) => void;
  plan: Planned | null;
  last?: Bodies["progress"];
  // How far the search for the last time is. Sets can be typed meanwhile.
  looking: Status;
  discomfort?: number | null;
}) {
  const columns = [
    ["reps", "Reps", "1000", "1"],
    ["load", `Load (${unit})`, "2000", "any"],
    ["seconds", "Hold (s)", "86400", "1"],
  ] as const;
  const now = setsFrom(rows, unit);
  const against =
    last?.sets?.length && now.length ? changeText(now, last.sets) : "";
  return (
    <>
      <div className="sets" role="group" aria-label="Sets">
        <div className="lastTime">
          <Loaded {...looking} failed="Could not look for the last time.">
            {last
              ? `Last time, ${shortDate(last.day)}: ${sessionText(last)}`
              : "No earlier session of this exercise."}
          </Loaded>
        </div>
        <div className="setRow setHead" aria-hidden="true">
          <span>Set</span>
          {columns.map(([key, label]) => (
            <span key={key}>{label}</span>
          ))}
          <span />
        </div>
        {rows.map((r, i) => (
          <div className="setRow" key={r.key}>
            <span>{i + 1}</span>
            {columns.map(([key, label, max, step]) => (
              <input
                key={key}
                type="number"
                inputMode={step === "any" ? "decimal" : "numeric"}
                min="0"
                max={max}
                step={step}
                aria-label={`Set ${i + 1} ${label}`}
                placeholder={
                  // A planned load only makes sense in its own unit.
                  plan?.[key] && (key !== "load" || plan.unit === unit)
                    ? String(plan[key])
                    : ""
                }
                value={r[key]}
                onChange={(e) =>
                  change(
                    rows.map((x) =>
                      x.key === r.key ? { ...x, [key]: e.target.value } : x,
                    ),
                  )
                }
              />
            ))}
            <button
              type="button"
              aria-label={`Remove set ${i + 1}`}
              onClick={() => change(rows.filter((x) => x.key !== r.key))}
            >
              ×
            </button>
          </div>
        ))}
        <div className="actions">
          <button
            type="button"
            disabled={rows.length >= 30}
            onClick={() => change([...rows, row()])}
          >
            + Add set
          </button>
          {!!last?.sets?.length && (
            <button
              type="button"
              onClick={() => {
                change(last.sets!.map(row));
                pickUnit(last.sets![0].unit);
              }}
            >
              Fill from last time
            </button>
          )}
          {plan && (
            <button
              type="button"
              onClick={() => {
                change(
                  Array.from({ length: plan.sets }, (_, i) => ({
                    ...(rows[i] ?? row()),
                    ...(plan.load != null && { load: String(plan.load) }),
                    reps: String(plan.reps ?? ""),
                    seconds: String(plan.seconds ?? ""),
                  })),
                );
                if (plan.load != null && plan.unit) pickUnit(plan.unit);
              }}
            >
              Fill as planned
            </button>
          )}
        </div>
        <p className="lastTime" role="status">
          {against && "Against last time: " + against}
        </p>
      </div>
      <Field label="Load unit">
        <select
          value={unit}
          onChange={(e) => pickUnit(loadUnits[e.target.selectedIndex])}
        >
          {loadUnits.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </Field>
      <Score label="Discomfort" name="discomfort" value={discomfort} />
    </>
  );
}
