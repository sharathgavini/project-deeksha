import { useRef, useState } from "react";
import { maxSessions } from "../../../src/contracts/learn.ts";
import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day } from "../../shared/dates.ts";
import { newId } from "../../shared/newId.ts";
import { RecordForm, Text } from "../../ui/RecordForm.tsx";
import { SessionFields } from "./SessionFields.tsx";
import type { PutStudy } from "./SessionForm.tsx";
import {
  draftOf,
  sessionChanges,
  sessionsOf,
  stateOf,
  type SessionDraft,
} from "./sessions.ts";

type Row = { key: string; item?: Item; draft: SessionDraft };

// A named plan with its sessions in order, saved in one write. Sessions that
// were completed or skipped keep their place and are not changed here.
export function PlanForm({
  records,
  items,
  plan,
  busy,
  error,
  put,
  done,
  cancel,
}: {
  records: Rec[];
  items: Item[];
  plan?: Rec<"studyPlan">;
  busy: boolean;
  error: string;
  put: PutStudy;
  done: (id: string) => void;
  cancel: () => void;
}) {
  const rowOf = (item?: Item): Row => ({
    key: item?.id ?? crypto.randomUUID(),
    item,
    draft: draftOf(records, item),
  });
  const [opened] = useState(() =>
    plan ? sessionsOf(plan.body, items).filter((i) => !i.removed) : [],
  );
  const [rows, set] = useState<Row[]>(() =>
    plan ? opened.map((i) => rowOf(i)) : [rowOf()],
  );
  const list = useRef<HTMLDivElement>(null);
  const swap = (at: number) =>
    set((now) =>
      now.map((r, i) => (i === at - 1 ? now[at] : i === at ? now[at - 1] : r)),
    );
  return (
    <RecordForm
      title={plan ? "Edit study plan" : "New study plan"}
      heading={!!plan}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={(v) => {
        if (!rows.length) throw Error("Add at least one session.");
        const saved = rows.map(({ item, draft }) =>
          item && item.status !== "Pending"
            ? { item, changes: [] }
            : sessionChanges(records, draft, item),
        );
        const kept = new Set(saved.map((s) => s.item.id));
        // Taken out here means removed, which Learn and Planner can undo. It
        // stays in the plan for that.
        const gone = opened.filter((i) => !kept.has(i.id));
        const others = (plan?.body.sessions ?? []).filter(
          (id) => !kept.has(id),
        );
        const sessions = [...saved.map((s) => s.item.id), ...others];
        if (sessions.length > maxSessions)
          throw Error("A study plan holds up to " + maxSessions + " sessions.");
        const id = plan?.id ?? newId("studyPlan");
        put(
          [
            ...saved.map((s) => s.item),
            ...gone.map((i) => ({ ...i, removed: day() })),
          ],
          [
            ...saved.flatMap((s) => s.changes),
            {
              ...{ kind: "studyPlan", id, parent: null },
              archived: plan?.archived ?? false,
              body: {
                ...{ title: v("title"), sessions },
                away: plan?.body.away ?? [],
              },
            },
          ],
          () => done(id),
        );
      }}
    >
      <div className="wide">
        <Text
          label="Name of the plan"
          name="title"
          value={plan?.body.title}
          required
          pattern=".*\S.*"
        />
      </div>
      <div className="sessions" ref={list}>
        {rows.map((r, i) => {
          const name = "Session " + (i + 1);
          const closed = r.item && r.item.status !== "Pending";
          return (
            <fieldset key={r.key}>
              <legend>
                {name}
                {closed && " · " + stateOf(r.item!, day())}
              </legend>
              {closed ? (
                <p className="wide">{r.item!.title}</p>
              ) : (
                <SessionFields
                  records={records}
                  draft={r.draft}
                  optional={!!r.item && !draftOf(records, r.item).topic}
                  change={(draft) =>
                    set((now) =>
                      now.map((x) => (x.key === r.key ? { ...x, draft } : x)),
                    )
                  }
                />
              )}
              <div className="actions">
                {i > 0 && (
                  <button
                    type="button"
                    aria-label={"Move up: " + name}
                    onClick={() => swap(i)}
                  >
                    Move up
                  </button>
                )}
                {!closed && rows.length > 1 && (
                  <button
                    type="button"
                    aria-label={"Remove: " + name}
                    onClick={() =>
                      set((now) => now.filter((x) => x.key !== r.key))
                    }
                  >
                    Remove
                  </button>
                )}
              </div>
            </fieldset>
          );
        })}
        <button
          type="button"
          disabled={rows.length >= maxSessions}
          onClick={() => {
            set((now) => [...now, rowOf()]);
            requestAnimationFrame(() =>
              list.current
                ?.querySelector<HTMLElement>("fieldset:last-of-type select")
                ?.focus(),
            );
          }}
        >
          + Session
        </button>
      </div>
    </RecordForm>
  );
}
