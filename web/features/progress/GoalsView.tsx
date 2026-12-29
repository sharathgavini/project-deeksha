import { useState } from "react";
import type { Measure } from "../../../src/contracts/progress.ts";
import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { shortDate } from "../../shared/dates.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Removed } from "../../ui/RecordForm.tsx";
import { goalProgress, goalUnit } from "../health/goalProgress.ts";
import { GoalBar } from "./GoalBar.tsx";
import { MeasureLabel } from "./MeasureLabel.tsx";
import { format } from "./progressMetrics.ts";
import { title } from "./progressText.ts";
import type { WeekProgress } from "./weekProgress.ts";

export function GoalsView({
  progress: { r, end, goals, point },
  records,
  items,
  show,
  chooseExercise,
  openOverview,
  busy,
  error,
  save,
}: Pick<Track, "busy" | "error" | "save"> & {
  progress: WeekProgress;
  records: Rec[];
  items: Item[];
  show: (measure: Measure) => void;
  chooseExercise: (item: string) => void;
  openOverview: () => void;
}) {
  const [refused, refuse] = useState("");
  const lift = (item: string) => r.lifts.find((l) => l.item === item)?.title;
  // One goal in use for each measure, and for strength each exercise.
  function restore(goal: WeekProgress["goals"][number]) {
    const { metric, exercise } = goal.body;
    const taken = goals.some(
      (g) => g.body.metric === metric && g.body.exercise === exercise,
    );
    refuse(
      taken
        ? `Archive the current ${title(metric)} goal first, then restore this one.`
        : "",
    );
    if (!taken) save([goal]);
  }
  return (
    <>
      <h2>Progress goals</h2>
      <p>
        Choose an area in Overview to set its starting point, target and date.
      </p>
      {!goals.length && (
        <button onClick={openOverview}>Choose an area ›</button>
      )}
      {goals.map((g) => {
        const m = g.body.metric;
        return (
          <button
            className="pg-grow"
            key={g.id}
            onClick={() => {
              if (m === "strength") chooseExercise(g.body.exercise);
              show(m);
            }}
          >
            <div>
              <MeasureLabel k={m} />
              {m === "strength" && <small>{lift(g.body.exercise)}</small>}
            </div>
            <GoalBar goal={g} value={point(g)} />
            <b>
              {g.body.from > end
                ? "Starts " + shortDate(g.body.from)
                : format(m, point(g))}
            </b>
            <span>›</span>
          </button>
        );
      })}
      {(refused || error) && <p role="alert">{refused || error}</p>}
      <Removed
        items={children(records, "milestone")}
        busy={busy}
        label={({ body: b }) =>
          [
            title(b.metric),
            lift(b.exercise),
            b.start + " to " + b.target,
            "from " + shortDate(b.from),
          ]
            .filter(Boolean)
            .join(" · ")
        }
        restore={restore}
      />
      <h2>Health goals</h2>
      {children(records, "goal").filter(active).length === 0 && (
        <p>Add training goals in Health.</p>
      )}
      {children(records, "goal")
        .filter(active)
        .map((g) => {
          const { actual, missing } = goalProgress(g, records, items, end);
          return (
            <div key={g.id} className="pg-health">
              <b>{g.body.metric}</b>{" "}
              {g.body.from > end
                ? "Starts " + shortDate(g.body.from)
                : (actual ?? "No data") +
                  " / " +
                  g.body.value +
                  " " +
                  goalUnit[g.body.metric]}{" "}
              {missing > 0 && " · " + missing + " missing"}{" "}
              {g.body.due && " · By " + shortDate(g.body.due)}
            </div>
          );
        })}
    </>
  );
}
