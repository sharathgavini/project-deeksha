import { useState } from "react";
import { maxSessions } from "../../../src/contracts/learn.ts";
import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { active, children } from "../../shared/records.ts";
import { Field } from "../../ui/Controls.tsx";
import { RecordForm } from "../../ui/RecordForm.tsx";
import { SessionFields } from "./SessionFields.tsx";
import { draftOf, planOf, sessionChanges } from "./sessions.ts";

// Entries and what goes with them, saved in one write.
export type PutStudy = (
  items: Item[],
  changes: Rec[],
  after: () => void,
) => void;

// Plans one session, or changes a study block from any screen.
export function SessionForm({
  records,
  item,
  topic,
  date = "",
  busy,
  error,
  put,
  done,
  cancel,
}: {
  records: Rec[];
  item?: Item;
  topic?: Rec<"topic">;
  date?: string;
  busy: boolean;
  error: string;
  put: PutStudy;
  done: () => void;
  cancel: () => void;
}) {
  const [draft, change] = useState(() => ({
    ...draftOf(records, item, topic),
    ...(!item && { date }),
  }));
  const plans = children(records, "studyPlan").filter(active);
  const current = item && planOf(records, item.id);
  const [plan, pick] = useState(current?.id ?? "");
  return (
    <RecordForm
      title={item ? "Edit session" : "New session"}
      heading={!!item}
      busy={busy}
      error={error}
      cancel={cancel}
      submit={() => {
        const next = sessionChanges(records, draft, item);
        const id = next.item.id;
        const target = plans.find((p) => p.id === plan);
        if (target !== current) {
          const listed = (p: Rec<"studyPlan">, sessions: string[]) =>
            next.changes.push({ ...p, body: { ...p.body, sessions } });
          if (current)
            listed(
              current,
              current.body.sessions.filter((s) => s !== id),
            );
          if (target) {
            if (target.body.sessions.length >= maxSessions)
              throw Error("This study plan is full. Start another one.");
            listed(target, [...target.body.sessions, id]);
          }
        }
        put([next.item], next.changes, done);
      }}
    >
      <SessionFields
        records={records}
        draft={draft}
        change={change}
        optional={!!item && !draftOf(records, item).topic}
      />
      {plans.length > 0 && (
        <Field label="Study plan">
          <select value={plan} onChange={(e) => pick(e.target.value)}>
            <option value="">No plan</option>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.body.title}
              </option>
            ))}
          </select>
        </Field>
      )}
    </RecordForm>
  );
}
