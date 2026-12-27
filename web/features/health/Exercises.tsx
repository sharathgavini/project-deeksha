import type { Category } from "../../../src/contracts/exercises.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { shortDate } from "../../shared/dates.ts";
import { plural } from "../../shared/plural.ts";
import { Table } from "./RecordTable.tsx";
import type { Props } from "./healthView.ts";
import { changeText, exercises, sessionText } from "./sessions.ts";

export function Exercises({
  records,
  category,
  open,
}: Props & { category: Category }) {
  return (
    <Table
      name={category + " exercises"}
      heads={["Exercise", "Last session", "Against the one before", "Sessions"]}
      empty={`Log a ${category} step from its block, and it appears here.`}
      rows={exercises(records, category).map((e) => {
        const [last] = e.logs;
        // In another session, which a replaced plan is not.
        const before = e.sessions[1]?.[0];
        const change =
          last.body.sets?.length && before?.body.sets?.length
            ? changeText(last.body.sets, before.body.sets)
            : "";
        return {
          id: e.item,
          open: () => open({ kind: "exercise", id: e.item, category }),
          title: e.title,
          detail: shortDate(last.body.day),
          cells: [
            sessionText(last.body),
            change || "Nothing to compare",
            plural(e.sessions.length, "session"),
          ],
        };
      })}
    />
  );
}

export function ExerciseHistory({
  records,
  id,
  category,
}: {
  records: Rec[];
  id: string;
  category: Category;
}) {
  const found = exercises(records, category).find((e) => e.item === id);
  const rows = found?.sessions.flatMap((logs, i) =>
    logs.map((s) => ({ s, before: found.sessions[i + 1]?.[0].body.sets })),
  );
  return rows?.map(({ s, before }) => {
    const change =
      s.body.sets?.length && before?.length
        ? changeText(s.body.sets, before)
        : "";
    return (
      <div className="round" key={s.id}>
        <time dateTime={s.body.day}>{shortDate(s.body.day)}</time>
        <b>{sessionText(s.body)}</b>
        {change && <p>{change}</p>}
        {s.body.note && <p>{s.body.note}</p>}
      </div>
    );
  });
}
