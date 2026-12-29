import { WeekNav } from "../../ui/WeekNav.tsx";
import { useEffect, useState } from "react";
import type { GarminHistory } from "../../../src/contracts/garmin.ts";
import { day, shift, shortDate } from "../../shared/dates.ts";
const labels = {
  sleepMinutes: "Sleep · min",
  sleepScore: "Sleep score",
  hrv: "Overnight HRV · ms",
  battery: "Body Battery high",
  restingHr: "Resting HR · bpm",
  stress: "Average stress",
  readiness: "Training readiness",
  recoveryHours: "Recovery · hours",
  acuteLoad: "Acute load",
};
export default function Recovery({
  load,
}: {
  load: (end: string) => Promise<GarminHistory>;
}) {
  const [date, set] = useState(day);
  const first = "2000-01-01";
  const previous = shift(date, -7),
    next = shift(date, 7);
  return (
    <section aria-label="Garmin recovery">
      <h2>Garmin recovery</h2>
      <WeekNav
        previous={
          date === first
            ? undefined
            : () => set(previous < first ? first : previous)
        }
        next={
          date >= day() ? undefined : () => set(next > day() ? day() : next)
        }
      >
        <label>
          Week ending
          <input
            type="date"
            max={day()}
            min={first}
            value={date}
            onChange={(e) => {
              if (e.target.validity.valid && e.target.value)
                set(e.target.value);
            }}
          />
        </label>
      </WeekNav>
      <Readings key={date} end={date} load={load} />
    </section>
  );
}
function Readings({
  load,
  end,
}: {
  end: string;
  load: (end: string) => Promise<GarminHistory>;
}) {
  const [result, show] = useState<GarminHistory | null>();
  useEffect(() => {
    let active = true;
    load(end).then(
      (r) => {
        if (active) show(r);
      },
      () => {
        if (active) show(null);
      },
    );
    return () => {
      active = false;
    };
  }, [end, load]);
  if (!result)
    return (
      <p role="status">
        {result === null ? "Could not load Garmin data." : "Loading…"}
      </p>
    );
  if (!result.days.length) return <p>No Garmin imports for this week.</p>;
  return (
    <>
      <p>Device summaries only. Manual logs are separate.</p>
      {result.days.map((d, i) => (
        <details key={d.day} open={!i}>
          <summary>
            {shortDate(d.day)} · Readiness {d.readiness ?? "—"} · HRV{" "}
            {d.hrv ?? "—"}
          </summary>
          <p>Archive checked {new Date(d.checked).toLocaleString()}</p>
          <dl>
            {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
              <div className="actions" key={k}>
                <dt>{labels[k]}</dt>
                <dd>{d[k] ?? "Not recorded"}</dd>
              </div>
            ))}
          </dl>
          {d.activities.map((a, j) => (
            <p key={j}>
              {a.type} · {a.minutes ?? "—"} min · {a.km ?? "—"} km ·{" "}
              {a.avgHr ?? "—"} bpm
            </p>
          ))}
        </details>
      ))}
    </>
  );
}
