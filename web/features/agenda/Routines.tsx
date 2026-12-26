import { useState } from "react";
import type { Rec } from "../../../src/contracts/records.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import { Removed } from "../../ui/RecordForm.tsx";
import { LibraryForm } from "./LibraryForm.tsx";
import { RoutineForm } from "./RoutineForm.tsx";
import "../../ui/records.css";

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
