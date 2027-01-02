import { measures, type Measure } from "../../../src/contracts/progress.ts";
import { shortDate } from "../../shared/dates.ts";
import { MeasureLabel } from "./MeasureLabel.tsx";
import { format } from "./progressMetrics.ts";
import { delta } from "./progressText.ts";
import type { WeekProgress } from "./weekProgress.ts";

export function PatternsView({
  progress: { r, days, heat },
  show,
  zoom,
}: {
  progress: WeekProgress;
  zoom: (range: number) => void;
  show: (measure: Measure) => void;
}) {
  return (
    <>
      <h2>{r.monthly ? "Twelve months in view" : "Eight weeks in view"}</h2>
      <button onClick={() => zoom(r.monthly ? 8 : 12)}>
        {r.monthly ? "Show eight weeks" : "Show twelve months"}
      </button>
      <div className="pg-flex pg-key">
        <p>
          {r.monthly ? "Months" : "Weeks"} ending on the dates below. Stronger
          colour means further toward the target, or a larger value if no goal
          is set.
        </p>
        <span aria-hidden="true">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <i key={n} data-heat={n} />
          ))}
        </span>
      </div>
      <div className="pg-heat pg-head" data-monthly={r.monthly}>
        <span>Area</span>
        <div>
          {r.starts.map((s, i) => (
            <span key={s}>
              {shortDate(r.ends[i]).split(" ").slice(0, 2).join(" ")}
            </span>
          ))}
        </div>
        <span>Weekly change</span>
      </div>
      {measures.map((m) => (
        <button
          className="pg-heat"
          data-monthly={r.monthly}
          key={m}
          onClick={() => show(m)}
        >
          <MeasureLabel k={m} />
          <div>
            {r.weeks.map((w, i) => (
              <span
                key={i}
                data-heat={heat(m, w[m].value)}
                title={w[m].coverage}
              >
                {w[m].value === null
                  ? ""
                  : m === "sleep"
                    ? format(m, w[m].value).replace("h ", ":").replace("m", "")
                    : w[m].value}
                {w[m].missing > 0 ? "*" : ""}
              </span>
            ))}
          </div>
          <span>{delta(r, m)}</span>
        </button>
      ))}
      <p>
        Each row uses its own scale. Weight and strength in kg, distance in km,
        sleep in hours and minutes, focus and creative work in hours. Rehab,
        nutrition, recall and project progress are percentages. * Partial
        coverage. An empty cell means missing.{" "}
        {r.monthly
          ? "The last month runs through the selected week."
          : days < 7
            ? "The last week is still in progress."
            : ""}
      </p>
    </>
  );
}
