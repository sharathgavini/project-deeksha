import { day, monday, shortDate } from "../../shared/dates.ts";
import { plural } from "../../shared/plural.ts";
import { active, children } from "../../shared/records.ts";
import { Removed } from "../../ui/RecordForm.tsx";
import { goalProgress, goalUnit } from "./goalProgress.ts";
import { figure, label, type Props } from "./healthView.ts";

export function Goals({ records, items, busy, save, open }: Props) {
  const goals = children(records, "goal");
  return (
    <section className="career" aria-label="Training goals">
      <div className="bar sectionBar">
        <h2>Goals</h2>
        <button aria-haspopup="dialog" onClick={() => open({ kind: "goal" })}>
          + New goal
        </button>
      </div>
      {!goals.some(active) && <p>Set a goal to compare with what you log.</p>}
      {goals.filter(active).map((g) => {
        const { metric, value, from, due } = g.body;
        const started = from <= day();
        const { actual, missing, reached } = goalProgress(
          g,
          records,
          items,
          day(),
        );
        return (
          <button
            className="card"
            key={g.id}
            aria-haspopup="dialog"
            onClick={() => open({ kind: "goal", id: g.id })}
          >
            {metric}:{" "}
            {started &&
              (actual === null ? "nothing recorded" : figure(metric, actual)) +
                " of "}
            {figure(metric, value)}
            {metric === "Sleep"
              ? " a night"
              : metric === "Ride time"
                ? " a week"
                : " " + goalUnit[metric]}
            <small>
              {[
                !started
                  ? "Starts " + shortDate(from)
                  : metric === "FTP"
                    ? "Latest FTP"
                    : from > monday(day())
                      ? "Since " + shortDate(from)
                      : "This week",
                reached && "Reached",
                missing > 0 &&
                  plural(missing, "ride") +
                    (metric === "Ride time"
                      ? " without a duration"
                      : " without a distance"),
                due && "by " + shortDate(due),
              ]
                .filter(Boolean)
                .join(" · ")}
            </small>
          </button>
        );
      })}
      <Removed
        items={goals}
        busy={busy}
        label={label}
        restore={(r) => save([r])}
      />
    </section>
  );
}
