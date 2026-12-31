import { useState } from "react";
import type { Category } from "../../../src/contracts/exercises.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { shortDate } from "../../shared/dates.ts";
import { useHasOlder, useView } from "../../shared/history.ts";
import { plural } from "../../shared/plural.ts";
import { Loaded, Turns } from "../../ui/Loaded.tsx";
import { Table } from "./RecordTable.tsx";
import type { Props } from "./healthView.ts";
import {
  changeText,
  history,
  sessionPage,
  sessionText,
  summaries,
} from "./sessions.ts";

export function Exercises({
  records,
  category,
  open,
}: Props & { category: Category }) {
  const older = useHasOlder();
  const all = useView(older ? { view: "exercises", category } : null);
  const list = older ? all.data?.exercises : summaries(records, category);
  return (
    <Loaded {...all} keep={!!list}>
      {category === "Gym" && (
        <div className="bar sectionBar">
          <h2>Gym exercises</h2>
        </div>
      )}
      <Table
        wide
        name={category + " exercises"}
        heads={[
          "Exercise",
          "Sessions",
          "Last session",
          "Against the one before",
        ]}
        empty={`Log a ${category} step from its block, and it appears here.`}
        rows={(list ?? []).map(({ item, title, sessions, last, before }) => {
          // In another session, which a replaced plan is not.
          const change =
            last.body.sets?.length && before?.body.sets?.length
              ? changeText(last.body.sets, before.body.sets)
              : "";
          return {
            id: item,
            open: () => open({ kind: "exercise", id: item, category }),
            title,
            detail: "",
            cells: [
              plural(sessions, "session"),
              shortDate(last.body.day) + " · " + sessionText(last.body),
              change || "Nothing to compare",
            ],
          };
        })}
      />
    </Loaded>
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
  // The days that each answer starts below. The first one has none.
  const [trail, turn] = useState<string[]>([]);
  const before = trail.at(-1);
  const older = useHasOlder();
  const answer = useView(
    older
      ? { view: "exercise", item: id, category, ...(before && { before }) }
      : null,
  );
  const logs = older
    ? answer.data?.logs
    : history(records).filter(
        (r) => r.step.item === id && r.category === category,
      );
  const { rows, next } = sessionPage(logs ?? [], !!answer.data?.more);
  return (
    <Loaded {...answer} keep={!!logs}>
      {rows.map(({ log: { id: key, body }, before: sets }) => {
        const change =
          body.sets?.length && sets?.length ? changeText(body.sets, sets) : "";
        return (
          <div className="round" key={key}>
            <time dateTime={body.day}>{shortDate(body.day)}</time>
            <b>{sessionText(body)}</b>
            {change && <p>{change}</p>}
            {body.note && <p>{body.note}</p>}
          </div>
        );
      })}
      <Turns
        what="sessions"
        earlier={next ? () => turn([...trail, next]) : undefined}
        later={trail.length ? () => turn(trail.slice(0, -1)) : undefined}
      />
    </Loaded>
  );
}
