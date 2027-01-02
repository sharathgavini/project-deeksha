import { useState } from "react";
import {
  templates,
  type Data,
  type Template,
} from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day, monday, shift, shortDate, weekday } from "../../shared/dates.ts";
import {
  period,
  together,
  useAccountFacts,
  useHistory,
  useView,
} from "../../shared/history.ts";
import { Field } from "../../ui/Controls.tsx";
import { Loaded } from "../../ui/Loaded.tsx";
import { defaults } from "../planner/schedule.ts";
import { copyWeek, templateDay, type Draft } from "./draft.ts";

export const span = (start: string) =>
  shortDate(start) + " – " + shortDate(shift(start, 6));

// Fills the week from an earlier one or from a template.
export function WeekTools({
  start,
  empty,
  ahead,
  draft,
  data,
  records,
  apply,
}: {
  start: string;
  // Nothing is in this week yet, so filling it is the first thing to do.
  empty: boolean;
  // The days of the week that can still be planned.
  ahead: string[];
  draft: Draft;
  data: Data;
  records: Rec[];
  apply: (draft: Draft) => void;
}) {
  const [picked, pickSource] = useState("");
  const [target, pickTarget] = useState("");
  const [template, pickTemplate] = useState<Template>("Work");
  const [opened] = useState(empty);
  const { from, older } = useAccountFacts();
  // The weeks that came with the account are complete. The server names the
  // ones before them.
  const here = [
    ...new Set(
      data.items
        .filter(
          (i) =>
            !i.removed &&
            i.date >= from &&
            i.date < start &&
            i.kind &&
            i.kind !== "goal",
        )
        .map((i) => monday(i.date)),
    ),
  ];
  const before = useView(
    ahead.length && older.entry && here.length < 12
      ? { view: "weeks", before: start }
      : null,
  );
  const sources = [...new Set([...here, ...(before.data?.weeks ?? [])])]
    .sort()
    .reverse()
    .slice(0, 12);
  const source = sources.includes(picked) ? picked : (sources[0] ?? "");
  const isOld = !!source && source < from;
  const loaded = useHistory(
    isOld ? period(["agenda"], source, shift(source, 6)) : null,
  );
  if (!ahead.length)
    return <p>This week is over. Go to a later week to plan.</p>;
  return (
    <details className="weekFold weekTools" open={opened}>
      <summary>Fill this week</summary>
      {source ? (
        <div>
          <Field label="Copy from">
            <select value={source} onChange={(e) => pickSource(e.target.value)}>
              {sources.map((s) => (
                <option key={s} value={s}>
                  {span(s)}
                </option>
              ))}
            </select>
          </Field>
          <button
            disabled={loaded.state !== "ready"}
            onClick={() => {
              const next = copyWeek(data, records, draft, source, start, day());
              const weeks = new Set(draft.weeks).add(source);
              apply(isOld ? { ...next, weeks: [...weeks] } : next);
            }}
          >
            Copy week
          </button>
          <Loaded {...together(before, loaded)} />
        </div>
      ) : (
        <Loaded {...before}>
          <p>No earlier week to copy yet. Start from a template.</p>
        </Loaded>
      )}
      <div>
        <Field label="Template">
          <select
            value={template}
            onChange={(e) => pickTemplate(e.target.value as Template)}
          >
            {templates.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="For">
          <select
            value={ahead.includes(target) ? target : ""}
            onChange={(e) => pickTarget(e.target.value)}
          >
            <option value="">Every day</option>
            {ahead.map((d) => (
              <option key={d} value={d}>
                {weekday(d)}
              </option>
            ))}
          </select>
        </Field>
        <button
          onClick={() =>
            apply(
              (ahead.includes(target) ? [target] : ahead).reduce(
                (next, d) =>
                  templateDay(
                    data,
                    next,
                    d,
                    data.templates?.[template] ?? defaults(template),
                  ),
                draft,
              ),
            )
          }
        >
          Add template
        </button>
      </div>
    </details>
  );
}
