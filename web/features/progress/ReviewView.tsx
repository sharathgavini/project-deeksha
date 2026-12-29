import { measures, type Measure } from "../../../src/contracts/progress.ts";
import { shift, shortDate } from "../../shared/dates.ts";
import { plural } from "../../shared/plural.ts";
import { downloadFile } from "../../shared/download.ts";
import { format } from "./progressMetrics.ts";
import { delta, title } from "./progressText.ts";
import { Trend } from "./Trend.tsx";
import type { WeekProgress } from "./weekProgress.ts";

export function ReviewView({
  progress: {
    r,
    week,
    end,
    days,
    state,
    describe,
    facts,
    entries,
    reflection,
    weeklyNote,
  },
  show,
  editReflection,
  entriesOpen,
}: {
  progress: WeekProgress;
  show: (measure: Measure) => void;
  editReflection: () => void;
  entriesOpen: () => void;
}) {
  return (
    <>
      <div className="pg-flex">
        <h2>Week in review</h2>
        <button
          onClick={() =>
            downloadFile(
              "progress-" + week + ".json",
              JSON.stringify(weeklyNote, null, 2),
              "application/json",
            )
          }
        >
          Export week
        </button>
      </div>
      <p>
        {plural(days - r.minimum - r.recovery, "normal day")} · {r.minimum}{" "}
        minimum · {r.recovery} recovery. Comparing with{" "}
        {shortDate(shift(week, -7))} – {shortDate(shift(end, -7))}.
      </p>
      <div className="pg-review">
        {[
          "Improved",
          "Further away",
          "Changed",
          "About the same",
          "Reduced week",
          "Not enough data",
        ].map((name) => {
          const list = measures.filter((m) => state(m) === name);
          return list.length ? (
            <section key={name}>
              <h3>
                {name === "Changed"
                  ? "Changes without a comparable goal"
                  : name}
              </h3>
              {list.map((m) => (
                <button key={m} onClick={() => show(m)}>
                  <div className="pg-flex">
                    <b>{title(m)}</b>
                    <Trend r={r} k={m} small />
                    <span>
                      {[format(m, r.now[m].value), delta(r, m)]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </div>
                  <p>
                    {describe(m)} {facts[m]}
                  </p>
                </button>
              ))}
            </section>
          ) : null;
        })}
      </div>
      <details>
        <summary>
          Agenda · {entries.filter((i) => i.status === "Pending").length}{" "}
          pending · {entries.filter((i) => i.status === "Skipped").length}{" "}
          skipped
        </summary>
        {entries.map((i) => (
          <p key={i.id}>
            {shortDate(i.date)} · {i.title} · {i.status}
            {i.timing &&
              " · " +
                (i.timing.actual ?? "Not recorded") +
                " / " +
                i.timing.minutes +
                " min"}
          </p>
        ))}
      </details>
      <button onClick={entriesOpen}>Open current week entries ›</button>
      <h3>What would you like to try next week?</h3>
      <p className="pg-note">{reflection?.body.note}</p>
      <button onClick={editReflection}>
        {reflection?.body.note ? "Edit reflection" : "+ Add reflection"}
      </button>
    </>
  );
}
