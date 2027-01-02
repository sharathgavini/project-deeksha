import { type RefObject } from "react";
import { measures, type Measure } from "../../../src/contracts/progress.ts";
import { shortDate } from "../../shared/dates.ts";
import { GoalBar } from "./GoalBar.tsx";
import { MeasureLabel } from "./MeasureLabel.tsx";
import { format, metrics } from "./progressMetrics.ts";
import { delta, title } from "./progressText.ts";
import { insights } from "./figureInsights.ts";
import { Insights } from "./Insights.tsx";
import { Trend } from "./Trend.tsx";
import type { WeekProgress } from "./weekProgress.ts";

// Every measure in a table, and the chosen one beside it. On a narrow screen
// the chosen one takes the place of the table.
export function OverviewView({
  progress: { r, week, end, goalFor, point, state, describe, facts },
  measure: k,
  range,
  zoom,
  inspecting,
  detail,
  show,
  chooseExercise,
  back,
  editGoal,
  openRecords,
  openReview,
}: {
  progress: WeekProgress;
  measure: Measure;
  range: number;
  zoom: (weeks: number) => void;
  inspecting: boolean;
  detail: RefObject<HTMLDivElement | null>;
  show: (measure: Measure) => void;
  chooseExercise: (item: string) => void;
  back: () => void;
  editGoal: () => void;
  openRecords: () => void;
  openReview: () => void;
}) {
  const goal = goalFor(k);
  const current = r.now[k];
  // What was never logged in these weeks stands below, without empty columns.
  const has = (m: Measure) => r.weeks.some((w) => w[m].value !== null);
  const filled = measures.filter(has);
  const empty = measures.filter((m) => !has(m));
  const row = (m: Measure) => (
    <button
      key={m}
      className="pg-row"
      aria-pressed={k === m}
      onClick={() => show(m)}
    >
      <MeasureLabel k={m} />
      <Trend r={r} k={m} small />
      <b>
        {format(m, r.now[m].value)}
        {r.now[m].missing > 0 ? "*" : ""}
      </b>
      <span>{delta(r, m)}</span>
      <span aria-hidden="true">›</span>
    </button>
  );
  return (
    <div className={"pg-split " + (inspecting ? "pg-inspect" : "")}>
      <div className="pg-table">
        {filled.length > 0 && (
          <div className="pg-row pg-head">
            <span>Area</span>
            <span>{r.monthly ? "12 months" : "8 weeks"}</span>
            <span>Current</span>
            <span>Change</span>
          </div>
        )}
        {filled.map(row)}
        {empty.length > 0 && (
          <details className="pg-none">
            <summary>
              Nothing logged yet <span>{empty.length}</span>
            </summary>
            {empty.map((m) => (
              <button
                key={m}
                className="pg-none-row"
                aria-pressed={k === m}
                onClick={() => show(m)}
              >
                <MeasureLabel k={m} />
                <span aria-hidden="true">›</span>
              </button>
            ))}
          </details>
        )}
        {filled.length > 0 && (
          <small>Change compares the same weekdays. * Partial coverage.</small>
        )}
      </div>
      <div ref={detail} tabIndex={-1} className="pg-lens">
        <button className="pg-back" onClick={back}>
          ‹ All areas
        </button>
        <div className="pg-flex">
          <h2>{title(k)}</h2>
          <div>
            {[
              [4, "1M"],
              [8, "8W"],
              [3, "3M"],
              [6, "6M"],
              [12, "12M"],
            ].map(([n, label]) => (
              <button
                key={n}
                aria-pressed={range === n}
                onClick={() => zoom(n as number)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {k === "strength" && r.lifts.length > 0 ? (
          <select
            aria-label="Exercise"
            value={r.lift?.item ?? ""}
            onChange={(e) => chooseExercise(e.target.value)}
          >
            {r.lifts.map((l) => (
              <option key={l.item} value={l.item}>
                {l.title}
              </option>
            ))}
          </select>
        ) : (
          <small>{metrics[k].measure}</small>
        )}
        <div className="pg-num">
          {(() => {
            if (current.value !== null) {
              return (
                <>
                  {format(k, current.value)}{" "}
                  <small>
                    {delta(r, k)
                      ? delta(r, k) + " vs last week"
                      : "Not enough data"}
                  </small>
                </>
              );
            }
            const visible = r.weeks.slice(-range);
            const lastIdx = visible.findLastIndex((w) => w[k].value !== null);
            if (lastIdx >= 0) {
              const lastDate = r.ends[r.ends.length - visible.length + lastIdx];
              return (
                <>
                  {format(k, visible[lastIdx][k].value)}{" "}
                  <small>Last recorded · {shortDate(lastDate)}</small>
                </>
              );
            }
            return (
              <>
                {format(k, null)} <small>Not enough data</small>
              </>
            );
          })()}
        </div>
        <Trend
          r={r}
          k={k}
          range={range}
          target={r.monthly ? undefined : goal?.body.target}
        />
        <Insights list={insights(r, k, goal?.body)} />
        <small>
          {current.coverage} · {shortDate(week)} – {shortDate(end)}
        </small>
        <section>
          {goal && <GoalBar goal={goal} value={point(goal)} />}
          <button disabled={k === "strength" && !r.lift} onClick={editGoal}>
            {goal ? "Edit goal" : "+ Set progress goal"}
          </button>
        </section>
        <div className="pg-kicker">This week</div>
        <h3>{state(k)}</h3>
        <p>
          {describe(k)} {facts[k]}
        </p>
        <div className="pg-flex">
          <button onClick={openRecords}>View records ↗</button>
          <button onClick={openReview}>Weekly review ›</button>
        </div>
      </div>
    </div>
  );
}
