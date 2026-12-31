import { useState } from "react";
import { areas } from "../../../src/contracts/plan.ts";
import type {
  Category,
  Demo,
  Target,
} from "../../../src/contracts/exercises.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Field } from "../../ui/Controls.tsx";
import { GripIcon, useRowDrag } from "../../ui/useRowDrag.tsx";
import { Long, RecordForm, Text, numberOrNull } from "../../ui/RecordForm.tsx";
import {
  CategoryPick,
  DemoPick,
  usePendingUpload,
  type Answer,
} from "../exercises/Demonstration.tsx";
import { categoryFor } from "../exercises/suggestCategory.ts";
import { itemOf, stepsFrom } from "./routines.ts";
import { TargetFields } from "./TargetFields.tsx";
import { newId } from "../../shared/newId.ts";

type Row = {
  key: string;
  title: string;
  source?: { id: string; title: string };
  amount: string;
  minutes: string;
  category?: Category | "";
  picked?: Demo;
  // Set where the routine was saved from a workout.
  target?: Target;
  instructions?: string;
};
const newRow = (): Row => ({
  key: crypto.randomUUID(),
  title: "",
  amount: "",
  minutes: "",
});

export function RoutineForm({
  routine,
  records,
  media,
  upload,
  busy,
  error,
  save,
  back,
}: Track & { routine?: Rec<"routine">; back: () => void }) {
  const files = usePendingUpload(upload);
  const library = children(records, "library");
  const [rows, set] = useState<Row[]>(
    () =>
      routine?.body.steps.map((s) => {
        const title = library.find((l) => l.id === s.item)?.body.title ?? "";
        return {
          key: crypto.randomUUID(),
          title,
          source: { id: s.item, title },
          amount: s.amount,
          minutes: s.minutes === null ? "" : String(s.minutes),
          target: s.target,
          instructions: s.instructions,
        };
      }) ?? [newRow()],
  );
  const [area, setArea] = useState(routine?.body.area ?? "Health");
  // Health steps say whether they are exercises. Once a library item has its
  // answers they are changed there, not in every routine that uses it.
  const ask = (row: Row) => {
    const saved: Answer = itemOf(row, library)?.body ?? {};
    const category = row.category ?? saved.category ?? categoryFor(row.title);
    const open =
      area === "Health" &&
      (saved.category === undefined ||
        (!!saved.category && saved.demo === undefined));
    return { saved, category, open };
  };
  const update = (key: string, patch: Partial<Row>) =>
    set(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const { listRef, handleProps } = useRowDrag<HTMLDivElement>((from, to) => {
    const next = [...rows];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    set(next);
  }, busy);
  return (
    <RecordForm
      title={routine ? "Edit routine" : "New routine"}
      busy={busy}
      error={error}
      cancel={back}
      submit={(v) => {
        files.check();
        const { steps, items } = stepsFrom(
          rows.map((r) => ({
            title: r.title,
            source: r.source,
            amount: r.amount.trim(),
            minutes: numberOrNull(r.minutes),
            target: r.target,
            instructions: r.instructions?.trim(),
            ...(ask(r).open && {
              category: ask(r).category,
              // An unconfirmed suggestion is left for later, not saved.
              demo: ask(r).category ? r.picked : undefined,
            }),
          })),
          records,
        );
        save(
          [
            ...items,
            {
              kind: "routine",
              id: routine?.id ?? newId("routine"),
              parent: null,
              archived: routine?.archived ?? false,
              body: {
                title: v("title"),
                area: v("area"),
                objective: v("objective"),
                steps,
              },
            },
          ],
          back,
        );
      }}
    >
      <Text
        label="Routine name"
        name="title"
        value={routine?.body.title}
        required
        pattern=".*\S.*"
      />
      <Field label="Area">
        <select
          name="area"
          value={area}
          onChange={(e) => setArea(e.target.value)}
        >
          {areas.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </Field>
      <Long
        label="Objective"
        name="objective"
        value={routine?.body.objective}
      />
      <div ref={listRef}>
        {rows.map((row, i) => (
          <fieldset className="dragRow" key={row.key}>
            <legend>Step {i + 1}</legend>
            <div className="dragRowHead">
              {rows.length > 1 && (
                <button
                  type="button"
                  className="dragHandle"
                  aria-label={`Reorder step ${i + 1}`}
                  title="Drag to reorder (or press Up/Down arrows)"
                  disabled={busy}
                  {...handleProps(row.key, i, rows.length)}
                >
                  <GripIcon />
                </button>
              )}
              <span />
              <button
                type="button"
                disabled={rows.length === 1}
                aria-label={`Remove step ${i + 1}`}
                onClick={() => set(rows.filter((r) => r.key !== row.key))}
              >
                Remove
              </button>
            </div>
            <input type="hidden" value={"" + row.picked} />
            <Field label="Step">
              <input
                required
                pattern=".*\S.*"
                maxLength={200}
                list="library"
                value={row.title}
                onChange={(e) => update(row.key, { title: e.target.value })}
              />
            </Field>
            {ask(row).open && (
              <CategoryPick
                value={ask(row).category}
                change={(category) => update(row.key, { category })}
              />
            )}
            {ask(row).open && ask(row).category && (
              <DemoPick
                title={row.title}
                saved={ask(row).saved}
                picked={row.picked}
                pick={(picked) =>
                  update(row.key, { picked, category: ask(row).category })
                }
                confirm
                media={media}
                upload={files.upload}
              />
            )}
            <Field label="Quantity">
              <input
                maxLength={200}
                placeholder="3 × 10"
                value={row.amount}
                onChange={(e) => update(row.key, { amount: e.target.value })}
              />
            </Field>
            <Field label="Minutes">
              <input
                type="number"
                min="1"
                max="1440"
                value={row.minutes}
                onChange={(e) => update(row.key, { minutes: e.target.value })}
              />
            </Field>
            {row.target && (
              <TargetFields
                target={row.target}
                change={(target) => update(row.key, { target })}
              />
            )}
            {row.instructions !== undefined && (
              <Field label="Instructions here">
                <textarea
                  rows={2}
                  maxLength={20000}
                  value={row.instructions}
                  onChange={(e) =>
                    update(row.key, { instructions: e.target.value })
                  }
                />
              </Field>
            )}
          </fieldset>
        ))}
      </div>
      <datalist id="library">
        {library.filter(active).map((l) => (
          <option key={l.id} value={l.body.title} />
        ))}
      </datalist>
      <button
        type="button"
        disabled={rows.length >= 50}
        onClick={() => set([...rows, newRow()])}
      >
        + Add step
      </button>
    </RecordForm>
  );
}
