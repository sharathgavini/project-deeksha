import { shortDate } from "../../shared/dates.ts";
import { format, fraction, metrics } from "./progressMetrics.ts";
import type { ProgressGoal } from "./weekProgress.ts";

export function GoalBar({
  goal,
  value,
}: {
  goal: ProgressGoal;
  value: number | null;
}) {
  const { metric: k, start, target, due } = goal.body;
  const pct = value === null ? null : fraction(start, target, value);
  const left =
    value === null ? null : Math.abs(Number((target - value).toFixed(1)));
  return (
    <div className="pg-goalbar">
      <div className="pg-flex">
        <strong>
          {pct === null
            ? "Awaiting data"
            : pct >= 100
              ? "Goal reached"
              : pct + "% of goal"}
        </strong>
        <small>
          {left !== null && pct !== null && pct < 100
            ? (metrics[k].unit === "%" ? left + " pts" : format(k, left)) +
              " to go"
            : shortDate(due)}
        </small>
      </div>
      <div className="pg-rail">
        <div style={{ width: Math.min(100, Math.max(0, pct ?? 0)) + "%" }} />
      </div>
      <div className="pg-flex">
        <small>Start {format(k, start)}</small>
        <small>
          Goal {format(k, target)} by {shortDate(due)}
        </small>
      </div>
    </div>
  );
}
