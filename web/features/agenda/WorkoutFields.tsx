import { useState, type ReactNode } from "react";
import type { Item } from "../../../src/contracts/plan.ts";
import {
  categories,
  type Category,
  type Demo,
} from "../../../src/contracts/exercises.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import type { Track } from "../../shared/records.ts";
import { Field } from "../../ui/Controls.tsx";
import { GripIcon, useRowDrag } from "../../ui/useRowDrag.tsx";
import { DemoIcon, DemoPick } from "../exercises/Demonstration.tsx";
import { AreaPick } from "./AreaPick.tsx";
import type { Area } from "./areas.ts";
import { planFrom } from "./routines.ts";
import { TargetFields } from "./TargetFields.tsx";
import { size, targetText } from "./steps.ts";
import {
  demoOf,
  exercisesFor,
  isLogged,
  newRow,
  newWorkout,
  routinesFor,
  withUsual,
  workoutFrom,
  workoutOf,
  type WorkoutDraft,
  type WorkoutRow,
} from "./workout.ts";
import "./workout.css";

// One exercise, closed to its name, dose and picture. Opening one closes the
// others. Its fields stay in the form, which checks and compares them.
function Fold({
  row,
  open,
  demo,
  media,
  children,
}: Pick<Track, "media"> & {
  row: WorkoutRow;
  open: boolean;
  demo: Demo;
  children: ReactNode;
}) {
  const [first] = useState(open || (!row.step && !row.title));
  const dose = [
    targetText(row.target),
    row.amount,
    row.minutes && row.minutes + " min",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <details
      className="exercise"
      open={first}
      onToggle={(e) => {
        const self = e.currentTarget;
        if (!self.open) return;
        self
          .closest(".workoutRows")!
          .querySelectorAll<HTMLDetailsElement>(".exercise[open]")
          .forEach((other) => other !== self && (other.open = false));
      }}
      // A closed field cannot say why it stops the form. The first one does.
      onInvalidCapture={(e) => {
        const field = e.target as HTMLInputElement;
        if (
          field.form?.querySelector(
            "input:invalid, select:invalid, textarea:invalid",
          ) === field
        )
          e.currentTarget.open = true;
      }}
    >
      <summary>
        <span>
          <b>{row.title || "New exercise"}</b>
          {dose && <small>{dose}</small>}
        </span>
        {demo && (
          <DemoIcon
            demo={demo}
            title={row.title}
            media={media}
            state="paused"
          />
        )}
      </summary>
      <div>{children}</div>
    </details>
  );
}

// Sets up the workout of one block, in the editor of the block and in its
// details. Null means that it has none.
export function WorkoutFields({
  item,
  plan,
  records,
  draft,
  change,
  required = false,
  media,
  upload,
}: Pick<Track, "media" | "upload"> & {
  item: Item;
  plan?: Rec<"plan">;
  records: Rec[];
  draft: WorkoutDraft | null;
  change: (draft: WorkoutDraft | null) => void;
  required?: boolean;
}) {
  const [picked, pick] = useState("");
  // Undefined takes every area of the routine.
  const [areas, setAreas] = useState<Area[]>();
  const kind = draft?.kind ?? "";
  const routines = draft
    ? routinesFor({ ...item, area: "Health" }, records, kind)
    : [];
  const routine = routines.find((r) => r.id === picked);
  const library = exercisesFor(records, kind);
  const rows = draft?.rows ?? [];
  const setRows = (next: WorkoutRow[]) =>
    draft && change({ ...draft, rows: next });
  const update = (key: string, patch: Partial<WorkoutRow>) =>
    setRows(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const { listRef, handleProps } = useRowDrag<HTMLDivElement>((from, to) => {
    const next = [...rows];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setRows(next);
  });
  return (
    <div className="workout" role="group" aria-label="Workout">
      <div className="workoutHead">
        <Field label="Workout type">
          <select
            required={required}
            value={draft ? kind || "other" : ""}
            onChange={(e) => {
              const chosen = e.target.value;
              if (!chosen) return change(null);
              const from =
                draft ?? (plan ? workoutOf(item, plan) : newWorkout(""));
              change({
                ...from,
                kind: chosen === "other" ? "" : (chosen as Category),
              });
            }}
          >
            <option value="" disabled={required}>
              {required ? "Choose" : "None"}
            </option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
            {draft && !kind && <option value="other">Other routine</option>}
          </select>
        </Field>
        {draft && (
          <Field label="Workout name">
            <input
              maxLength={200}
              placeholder={kind === "Gym" ? "Push, Pull, Legs…" : kind}
              value={draft.title}
              onChange={(e) => change({ ...draft, title: e.target.value })}
            />
          </Field>
        )}
      </div>
      {!draft && plan && <p>Saving clears the workout. Its log is kept.</p>}
      {draft && (
        <>
          {routines.length > 0 && (
            <details className="saved" open={!rows.length}>
              <summary>Use a saved routine</summary>
              <div className="workoutPick">
                <Field label="Saved routine">
                  <select
                    value={picked}
                    onChange={(e) => {
                      pick(e.target.value);
                      setAreas(undefined);
                    }}
                  >
                    <option value="">Choose</option>
                    {routines.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.body.title}
                      </option>
                    ))}
                  </select>
                </Field>
                {routine && (
                  <AreaPick
                    steps={planFrom(routine, records, item).body.steps}
                    chosen={areas}
                    change={setAreas}
                  />
                )}
                <button
                  type="button"
                  disabled={!routine}
                  onClick={() => {
                    change(workoutFrom(routine!, records, item, kind, areas));
                    pick("");
                    setAreas(undefined);
                  }}
                >
                  Use routine
                </button>
              </div>
            </details>
          )}
          <div className="workoutRows" ref={listRef}>
            {rows.map((row, i) => {
              const logged =
                row.saved && plan && isLogged(records, plan, row.step!.key);
              const name = `exercise ${i + 1}`;
              return (
                <div
                  className="workoutRow dragRow"
                  role="group"
                  aria-label={`Exercise ${i + 1}`}
                  key={row.key}
                >
                  {rows.length > 1 && (
                    <button
                      type="button"
                      className="dragHandle"
                      aria-label={`Reorder ${name}`}
                      title="Drag to reorder (or press Up/Down arrows)"
                      {...handleProps(row.key, i, rows.length)}
                    >
                      <GripIcon />
                    </button>
                  )}
                  {logged ? (
                    <p>
                      {/* A new order counts as a change. */}
                      <input type="hidden" value={row.key} />
                      <b>{row.step!.title}</b>
                      <br />
                      <small>
                        {[size(row.step!), "Logged, so it stays as it was."]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </p>
                  ) : (
                    <Fold
                      row={row}
                      open={rows.length === 1}
                      demo={demoOf(row, library, kind)}
                      media={media}
                    >
                      <Field label="Exercise">
                        <input
                          required
                          autoFocus={!row.step && !row.title}
                          pattern=".*\S.*"
                          title="A name needs more than spaces."
                          maxLength={200}
                          list="exercises"
                          value={row.title}
                          onChange={(e) =>
                            update(row.key, {
                              title: e.target.value,
                              // It was chosen for the name before.
                              demo: undefined,
                            })
                          }
                          onBlur={() => {
                            const usual = withUsual(row, library);
                            if (usual !== row) update(row.key, usual);
                          }}
                        />
                      </Field>
                      <TargetFields
                        target={row.target}
                        change={(target) => update(row.key, { target })}
                      />
                      {/* Only where a routine or the library has them. */}
                      {(row.amount || row.step?.amount) && (
                        <Field label="Quantity">
                          <input
                            maxLength={200}
                            value={row.amount}
                            onChange={(e) =>
                              update(row.key, { amount: e.target.value })
                            }
                          />
                        </Field>
                      )}
                      {(row.minutes || row.step?.minutes) && (
                        <Field label="Minutes">
                          <input
                            type="number"
                            min="1"
                            max="1440"
                            value={row.minutes}
                            onChange={(e) =>
                              update(row.key, { minutes: e.target.value })
                            }
                          />
                        </Field>
                      )}
                      <Field
                        label={
                          kind === "Rehab"
                            ? "Prescribed instructions"
                            : "Instructions"
                        }
                      >
                        <textarea
                          rows={2}
                          maxLength={20000}
                          value={row.instructions}
                          onChange={(e) =>
                            update(row.key, { instructions: e.target.value })
                          }
                        />
                      </Field>
                      {kind && row.title.trim() && (
                        <div>
                          {/* A new choice counts as a change. */}
                          <input type="hidden" value={"" + row.demo} />
                          <DemoPick
                            title={row.title}
                            saved={{
                              demo: demoOf(row, library, kind) || undefined,
                            }}
                            picked={row.demo}
                            pick={(demo) => update(row.key, { demo })}
                            confirm
                            media={media}
                            upload={upload}
                          />
                        </div>
                      )}
                      <button
                        type="button"
                        className="away"
                        aria-label={`Remove ${name}`}
                        onClick={() =>
                          setRows(rows.filter((r) => r.key !== row.key))
                        }
                      >
                        Remove exercise
                      </button>
                    </Fold>
                  )}
                </div>
              );
            })}
          </div>
          <datalist id="exercises">
            {library.map((l) => (
              <option key={l.id} value={l.body.title} />
            ))}
          </datalist>
          <div className="workoutActions">
            <button
              type="button"
              disabled={rows.length >= 50}
              onClick={() => setRows([...rows, newRow()])}
            >
              + Add exercise
            </button>
          </div>
          {rows.length > 0 && (
            <label className="reuse">
              <input
                type="checkbox"
                checked={draft.reuse}
                onChange={(e) => change({ ...draft, reuse: e.target.checked })}
              />
              Also save as a routine
            </label>
          )}
        </>
      )}
    </div>
  );
}
