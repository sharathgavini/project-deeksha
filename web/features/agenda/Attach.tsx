import { useState } from "react";
import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { shortDate } from "../../shared/dates.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Field } from "../../ui/Controls.tsx";
import { appointments } from "../career/applications.ts";
import { planFrom } from "./routines.ts";

export function Attach({ item, records, busy, save }: Track & { item: Item }) {
  const [routine, pickRoutine] = useState("");
  const [link, pickLink] = useState("");
  const plan = children(records, "plan").find(
    (p) => active(p) && p.body.entry === item.id,
  );
  // Offered up front only while the block has nothing attached.
  const [fresh] = useState(
    () =>
      !plan &&
      ![...children(records, "study"), ...children(records, "prep")].some(
        (r) => !r.archived && r.body.entry === item.id,
      ),
  );
  const routines = children(records, "routine")
    .filter(active)
    .sort(
      (a, b) =>
        Number(b.body.area === item.area) - Number(a.body.area === item.area),
    );
  const linked = (kind: "study" | "prep", parent: string) =>
    children(records, kind, parent).find((r) => r.body.entry === item.id);
  const free = (kind: "study" | "prep") => (r: Rec) =>
    active(r) && !(linked(kind, r.id)?.archived === false);
  const topics = children(records, "topic").filter(free("study"));
  const rounds = appointments(records)
    .map((a) => a.round)
    .filter(free("prep"));
  return (
    <details open={fresh}>
      <summary>{plan ? "Change plan or links" : "Add a plan or link"}</summary>
      <div className="attach">
        {routines.length ? (
          <>
            <Field label="Routine">
              <select
                value={routine}
                onChange={(e) => pickRoutine(e.target.value)}
              >
                <option value="">Choose</option>
                {routines.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.body.title}
                  </option>
                ))}
              </select>
            </Field>
            <button
              disabled={busy || !routine}
              onClick={() => {
                const source = routines.find((r) => r.id === routine)!;
                save(
                  [
                    // The replaced plan and its log stay on record.
                    ...(plan ? [{ ...plan, archived: true }] : []),
                    planFrom(source, records, item),
                  ],
                  () => pickRoutine(""),
                );
              }}
            >
              {plan ? "Replace plan" : "Attach routine"}
            </button>
            {plan && (
              <small>
                The current plan and what was logged stay on record.
              </small>
            )}
          </>
        ) : (
          <p>Build a routine under Planner, then attach it here.</p>
        )}
        {(topics.length > 0 || rounds.length > 0) && (
          <>
            <Field label="Topic or interview">
              <select value={link} onChange={(e) => pickLink(e.target.value)}>
                <option value="">Choose</option>
                {topics.length > 0 && (
                  <optgroup label="Learn">
                    {topics.map((t) => (
                      <option key={t.id} value={"study/" + t.id}>
                        {t.body.title}
                      </option>
                    ))}
                  </optgroup>
                )}
                {rounds.length > 0 && (
                  <optgroup label="Career">
                    {rounds.map((r) => (
                      <option key={r.id} value={"prep/" + r.id}>
                        {r.body.title} · {shortDate(r.body.day)}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </Field>
            <button
              disabled={busy || !link}
              onClick={() => {
                const [kind, parent] = link.split("/") as [
                  "study" | "prep",
                  string,
                ];
                const old = linked(kind, parent);
                save(
                  [
                    old
                      ? { ...old, archived: false }
                      : {
                          kind,
                          id: crypto.randomUUID(),
                          parent,
                          archived: false,
                          body: { entry: item.id },
                        },
                  ],
                  () => pickLink(""),
                );
              }}
            >
              Link
            </button>
          </>
        )}
      </div>
    </details>
  );
}
