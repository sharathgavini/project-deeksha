import { WeekNav } from "../../ui/WeekNav.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { useEffect, useState } from "react";
import type {
  GarminActivity,
  GarminHistory,
  RecoveryDay,
} from "../../../src/contracts/garmin.ts";
import { day, shift, shortDate } from "../../shared/dates.ts";
import { hours } from "./rideFigures.ts";
import "./recovery.css";
const labels = {
  sleepMinutes: "Sleep",
  sleepScore: "Sleep score",
  hrv: "Overnight HRV",
  restingHr: "Resting HR",
  stress: "Average stress",
  readiness: "Training readiness",
};
type Metric = keyof typeof labels;
const heroMetrics: Metric[] = ["readiness", "sleepMinutes", "hrv"];
const detailMetrics: Metric[] = ["sleepScore", "restingHr", "stress"];
const units: Partial<Record<Metric, string>> = {
  hrv: " ms",
  restingHr: " bpm",
};
const figure = (metric: Metric, value: number) =>
  metric === "sleepMinutes"
    ? hours(Math.round(value))
    : value + (units[metric] ?? "");
const joined = (parts: (string | false)[]) => parts.filter(Boolean).join(" · ");
const heading = (d: RecoveryDay) =>
  joined([
    shortDate(d.day),
    d.sleepMinutes !== null &&
      "Sleep " + figure("sleepMinutes", d.sleepMinutes),
    d.hrv !== null && "HRV " + d.hrv,
  ]);
// Garmin sends names such as strength_training.
const activityName = (type: string) => {
  const words = type.replaceAll("_", " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
const activityFigures = (a: GarminActivity) =>
  joined([
    a.minutes !== null && hours(Math.round(a.minutes)),
    a.km !== null && a.km + " km",
    a.avgHr !== null && Math.round(a.avgHr) + " bpm",
  ]);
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
        {date < day() && (
          <button
            type="button"
            className="recoveryToday"
            onClick={() => set(day())}
          >
            Today
          </button>
        )}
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
    return result === null ? (
      <p role="status">Could not load Garmin data.</p>
    ) : (
      <Skeleton rows={4} />
    );
  if (!result.days.length) return <p>No Garmin imports for this week.</p>;
  return (
    <>
      {result.days.map((d, i) => (
        <details key={d.day} open={!i}>
          <summary>{heading(d)}</summary>
          <DayReadings day={d} />
        </details>
      ))}
      <p className="note">Device summaries only. Manual logs are separate.</p>
    </>
  );
}
function DayReadings({ day: d }: { day: RecoveryDay }) {
  const cell = (k: Metric) => {
    const value = d[k];
    return (
      <div key={k}>
        <dt>{labels[k]}</dt>
        <dd className={value === null ? "missing" : undefined}>
          {value === null ? "Not recorded" : figure(k, value)}
        </dd>
      </div>
    );
  };
  return (
    <div className="recoveryDay">
      <dl className="recoveryHero">{heroMetrics.map(cell)}</dl>
      <dl>{detailMetrics.map(cell)}</dl>
      {d.activities.length > 0 && (
        <ul aria-label="Activities">
          {d.activities.map((a, j) => (
            <li key={j}>
              <span>{activityName(a.type)}</span>
              <span>{activityFigures(a)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="note">
        Checked{" "}
        {new Date(d.checked).toLocaleString("en-GB", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        })}
      </p>
    </div>
  );
}
