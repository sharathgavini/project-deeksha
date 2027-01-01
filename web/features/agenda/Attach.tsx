import { useState } from "react";
import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { shortDate } from "../../shared/dates.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Field } from "../../ui/Controls.tsx";
import { appointments } from "../career/applications.ts";
import { AreaPick } from "./AreaPick.tsx";
import type { Area } from "./areas.ts";
import { blockArea, ridden } from "./purpose.ts";
import { planFrom } from "./routines.ts";
import { routinesFor, workoutKind } from "./workout.ts";

export function Attach({
  item,
  records,
  busy,
  save,
  create,
}: Track & {
  item: Item;
  // Opens the form for a workout of this block alone.
  create: () => void;
}) {
  const [routine, pickRoutine] = useState("");
  // Undefined takes every area of the routine.
  const [areas, setAreas] = useState<Area[]>();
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
  // Only new attachments are filtered. Existing links render in BlockDetails.
  const area = blockArea(item);
  const study = area === "Learn";
  const prep = area === "Career";
  const training = area === "Health";
  const category = workoutKind(item, plan);
  const routines = routinesFor(item, records, category);
  const source = routines.find((r) => r.id === routine);
  const linked = (kind: "study" | "prep", parent: string) =>
    children(records, kind, parent).find((r) => r.body.entry === item.id);
  const free = (kind: "study" | "prep") => (r: Rec) =>
    active(r) && !(linked(kind, r.id)?.archived === false);
  const topics = study ? children(records, "topic").filter(free("study")) : [];
  const rounds = prep
    ? appointments(records)
        .map((a) => a.round)
        .filter(free("prep"))
    : [];
  if (
    ridden(item) ||
    (!routines.length &&
      !topics.length &&
      !rounds.length &&
      (!training || plan))
  )
    return null;
  const summary = training
    ? plan
      ? "Change routine"
      : category === "Gym"
        ? "Choose gym day"
        : "Choose routine"
    : study
      ? "Study options"
      : prep
        ? "Preparation options"
        : "Choose routine";
  return (
    <details open={fresh}>
      <summary>{summary}</summary>
      <div className="attach">
        {routines.length > 0 && (
          <>
            <Field label="Routine">
              <select
                value={routine}
                onChange={(e) => {
                  pickRoutine(e.target.value);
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
            {source && (
              <AreaPick
                steps={planFrom(source, records, item).body.steps}
                chosen={areas}
                change={setAreas}
              />
            )}
            <button
              disabled={busy || !source}
              onClick={() => {
                save(
                  [
                    // The replaced plan and its log stay on record.
                    ...(plan ? [{ ...plan, archived: true }] : []),
                    planFrom(source!, records, item, areas),
                  ],
                  () => {
                    pickRoutine("");
                    setAreas(undefined);
                  },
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
        )}
        {training && !plan && <button onClick={create}>Create workout</button>}
        {(topics.length > 0 || rounds.length > 0) && (
          <>
            <Field label={study ? "Topic" : "Interview"}>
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
