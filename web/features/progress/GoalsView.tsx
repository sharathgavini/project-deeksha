import type { Measure } from "../../../src/contracts/progress.ts";
import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { shortDate } from "../../shared/dates.ts";
import { active, children } from "../../shared/records.ts";
import { goalProgress, goalUnit } from "../health/goalProgress.ts";
import { GoalBar } from "./GoalBar.tsx";
import { MeasureLabel } from "./MeasureLabel.tsx";
import { format } from "./progressMetrics.ts";
import type { WeekProgress } from "./weekProgress.ts";

export function GoalsView({
  progress: { r, end, goals, point },
  records,
  items,
  show,
  chooseExercise,
  openOverview,
}: {
  progress: WeekProgress;
  records: Rec[];
  items: Item[];
  show: (measure: Measure) => void;
  chooseExercise: (item: string) => void;
  openOverview: () => void;
}) {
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
              {m === "strength" && (
                <small>
                  {r.lifts.find((l) => l.item === g.body.exercise)?.title}
                </small>
              )}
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
                : (actual ?? "—") +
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
