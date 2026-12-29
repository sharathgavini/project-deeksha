import { useState } from "react";
import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day, shortDate } from "../../shared/dates.ts";
import { studyPlanRequest, useHistory } from "../../shared/history.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import { Loaded } from "../../ui/Loaded.tsx";
import { PlanForm } from "./PlanForm.tsx";
import type { PutStudy } from "./SessionForm.tsx";
import {
  archivePlan,
  restorePlan,
  sessionsOf,
  stateOf,
  topicsOf,
} from "./sessions.ts";

// One study plan with all of its sessions, also those of other years.
export function PlanDetails({
  plan,
  records,
  items,
  busy,
  error,
  put,
  open,
  close,
}: {
  plan: Rec<"studyPlan">;
  records: Rec[];
  items: Item[];
  busy: boolean;
  error: string;
  put: PutStudy;
  open: (session: Item) => void;
  close: () => void;
}) {
  const history = useHistory(studyPlanRequest(plan.id));
  const [editing, edit] = useState(false);
  const all = sessionsOf(plan.body, items);
  const here = all.filter((i) => !i.removed);
  const removed = all.filter((i) => i.removed);
  const completed = here.filter((i) => i.status === "Done").length;
  const change = (next: { items: Item[]; plan: Rec<"studyPlan"> }) =>
    put(next.items, [next.plan], () => {});
  return (
    <Drawer
      title={plan.body.title}
      subtitle={"Study plan" + (plan.archived ? " · Archived" : "")}
      onClose={close}
    >
      <Loaded {...history}>
        {editing ? (
          <PlanForm
            {...{ plan, records, items, busy, error, put }}
            done={() => edit(false)}
            cancel={() => edit(false)}
          />
        ) : (
          <>
            {error && <p role="alert">{error}</p>}
            {plan.archived ? (
              <p>
                Its open sessions are out of Today and Planner. Restoring the
                plan brings them back. What was completed stays.
              </p>
            ) : (
              <>
                <p>
                  {completed} of {here.length} completed
                </p>
                <div className="actions">
                  <button disabled={busy} onClick={() => edit(true)}>
                    Edit plan
                  </button>
                </div>
              </>
            )}
            <ol className="sessionList">
              {here.map((i) => (
                <li key={i.id}>
                  <button className="card" onClick={() => open(i)}>
                    {topicsOf(records, i.id)[0]?.body.title ?? i.title}
                    <small>
                      {[
                        i.date ? shortDate(i.date) : "Unscheduled",
                        i.time,
                        i.timing && i.timing.minutes + " min",
                        i.date && stateOf(i, day()),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                    {i.note && <small>{i.note}</small>}
                  </button>
                </li>
              ))}
            </ol>
            {!plan.archived && removed.length > 0 && (
              <details>
                <summary>Removed sessions ({removed.length})</summary>
                {removed.map((i) => (
                  <div className="bar" key={i.id}>
                    <span>{i.title}</span>
                    <button
                      disabled={busy}
                      aria-label={"Restore " + i.title}
                      onClick={() => {
                        const { removed: _, ...back } = i;
                        put([back], [], () => {});
                      }}
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </details>
            )}
            <button
              disabled={busy}
              onClick={() =>
                change(
                  plan.archived
                    ? restorePlan(plan, items)
                    : archivePlan(plan, items, day()),
                )
              }
            >
              {plan.archived ? "Restore plan" : "Archive plan"}
            </button>
          </>
        )}
      </Loaded>
    </Drawer>
  );
}
