import { useState } from "react";
import { areas } from "./plan";
import { Drawer } from "./ui/Drawer";
import { Field } from "./ui/Controls";
import { Long, RecordForm, Removed, Text, numberOrNull } from "./ui/Records";
import {
  active,
  children,
  itemOf,
  stepsFrom,
  type Category,
  type Demo,
  type Rec,
  type Track,
} from "./track";
import { movements, suggest } from "./moves";
import {
  CategoryPick,
  DemoPick,
  candidate,
  type Answer,
} from "./ui/Demonstration";
import "./career.css";

type Row = {
  key: string;
  title: string;
  source?: { id: string; title: string };
  amount: string;
  minutes: string;
  category?: Category | "";
  picked?: Demo;
};
// A known name fills in the category, which stays visible and editable.
const categoryFor = (title: string) => {
  const [match] = suggest(title);
  return match && movements[match].group;
};
const newRow = (): Row => ({
  key: crypto.randomUUID(),
  title: "",
  amount: "",
  minutes: "",
});

function RoutineForm({
  routine,
  records,
  media,
  upload,
  busy,
  error,
  save,
  back,
}: Track & { routine?: Rec<"routine">; back: () => void }) {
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
  function move(i: number, by: number) {
    const next = [...rows];
    next.splice(i + by, 0, ...next.splice(i, 1));
    set(next);
  }
  return (
    <RecordForm
      title={routine ? "Edit routine" : "New routine"}
      busy={busy}
      error={error}
      cancel={back}
      submit={(v) => {
        const { steps, items } = stepsFrom(
          rows.map((r) => ({
            title: r.title,
            source: r.source,
            amount: r.amount.trim(),
            minutes: numberOrNull(r.minutes),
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
              id: routine?.id ?? crypto.randomUUID(),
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
      {rows.map((row, i) => (
        <fieldset key={row.key}>
          <legend>Step {i + 1}</legend>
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
              upload={upload}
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
          <div className="actions">
            <button
              type="button"
              disabled={!i}
              aria-label={`Move step ${i + 1} up`}
              onClick={() => move(i, -1)}
            >
              Up
            </button>
            <button
              type="button"
              disabled={i === rows.length - 1}
              aria-label={`Move step ${i + 1} down`}
              onClick={() => move(i, 1)}
            >
              Down
            </button>
            <button
              type="button"
              disabled={rows.length === 1}
              aria-label={`Remove step ${i + 1}`}
              onClick={() => set(rows.filter((r) => r.key !== row.key))}
            >
              Remove
            </button>
          </div>
        </fieldset>
      ))}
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

function LibraryForm({
  item,
  media,
  upload,
  busy,
  error,
  save,
  back,
}: Track & { item?: Rec<"library">; back: () => void }) {
  const b = item?.body;
  const [title, setTitle] = useState(b?.title ?? "");
  const [chosen, setCategory] = useState(b?.category);
  const [picked, pick] = useState<Demo>();
  const category = chosen ?? categoryFor(title);
  const demo = category ? candidate(title, b ?? {}, picked) : "";
  const unsaved = !!demo && demo !== b?.demo;
  return (
    <RecordForm
      title={item ? "Edit library item" : "New library item"}
      busy={busy}
      error={error}
      cancel={back}
      action={unsaved ? "Use animation & save" : "Save"}
      extra={
        unsaved && (
          <button name="without" value="1" disabled={busy}>
            Save without animation
          </button>
        )
      }
      submit={(v) => {
        save(
          [
            {
              kind: "library",
              id: item?.id ?? crypto.randomUUID(),
              parent: null,
              archived: item?.archived ?? false,
              body: {
                title: v("title"),
                instructions: v("instructions"),
                link: v("link"),
                amount: v("amount"),
                minutes: numberOrNull(v("minutes")),
                category,
                demo: !category ? b?.demo : v("without") ? "" : demo,
                equipment: v("equipment"),
              },
            },
          ],
          back,
        );
      }}
    >
      <Text
        label="Name"
        name="title"
        value={b?.title}
        onChange={(e) => setTitle(e.target.value)}
        required
        pattern=".*\S.*"
      />
      <CategoryPick value={category} change={setCategory} />
      {category && (
        <DemoPick
          title={title}
          saved={b ?? {}}
          picked={picked}
          pick={(next) => {
            pick(next);
            // Keep the category that offered it if the name changes.
            setCategory(category);
          }}
          media={media}
          upload={upload}
        />
      )}
      <Text label="Equipment" name="equipment" value={b?.equipment} />
      <Text label="Usual quantity" name="amount" value={b?.amount} />
      <Text
        label="Usual minutes"
        name="minutes"
        type="number"
        min="1"
        max="1440"
        value={b?.minutes}
      />
      <Text
        label="Resource link"
        name="link"
        type="url"
        pattern="https?://.+"
        maxLength={2000}
        value={b?.link}
      />
      <Long
        label={
          category === "Rehab" ? "Prescribed instructions" : "Instructions"
        }
        name="instructions"
        value={b?.instructions}
      />
    </RecordForm>
  );
}

type View =
  | { name: "list" }
  | { name: "routine"; edit?: Rec<"routine"> }
  | { name: "library"; edit?: Rec<"library"> };
export default function Routines({
  close,
  ...track
}: Track & { close: () => void }) {
  const { records, busy, error, save } = track;
  const [view, go] = useState<View>({ name: "list" });
  const back = () => go({ name: "list" });
  const list = (kind: "routine" | "library", empty: string) => {
    const all = children(records, kind) as Rec<"routine" | "library">[];
    const noun = kind === "routine" ? "routine" : "item";
    return (
      <>
        {!all.some(active) && <p>{empty}</p>}
        {all.filter(active).map((r) => (
          <div className="bar entryBar" key={r.id}>
            <span>
              {r.body.title}
              <small>
                {r.kind === "routine"
                  ? `${r.body.area} · ${r.body.steps.length} ${r.body.steps.length === 1 ? "step" : "steps"}`
                  : [r.body.amount, r.body.minutes && r.body.minutes + " min"]
                      .filter(Boolean)
                      .join(" · ")}
              </small>
            </span>
            <div className="actions">
              <button
                aria-label={`Edit ${noun}: ${r.body.title}`}
                onClick={() => go({ name: kind, edit: r } as View)}
              >
                Edit
              </button>
              <button
                disabled={busy}
                aria-label={`Archive ${noun}: ${r.body.title}`}
                onClick={() => save([{ ...r, archived: true }])}
              >
                Archive
              </button>
            </div>
          </div>
        ))}
        <Removed
          items={all}
          busy={busy}
          label={(r) => (r as Rec<"routine" | "library">).body.title}
          restore={(r) => save([r])}
        />
      </>
    );
  };
  return (
    <div className="career">
      <Drawer
        title="Routines"
        subtitle="Edits apply to plans you attach from now on."
        onClose={close}
      >
        {view.name === "routine" ? (
          <RoutineForm {...track} routine={view.edit} back={back} />
        ) : view.name === "library" ? (
          <LibraryForm {...track} item={view.edit} back={back} />
        ) : (
          <>
            {error && <p role="alert">{error}</p>}
            <div className="bar sectionBar">
              <h3>Routines</h3>
              <button onClick={() => go({ name: "routine" })}>
                + New routine
              </button>
            </div>
            {list("routine", "Add a routine, then attach it to a block.")}
            <div className="bar sectionBar">
              <h3>Library</h3>
              <button onClick={() => go({ name: "library" })}>
                + New item
              </button>
            </div>
            {list("library", "Steps you add to a routine are kept here.")}
          </>
        )}
      </Drawer>
    </div>
  );
}
