import { WeekNav } from "../../ui/WeekNav.tsx";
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
  battery: "Body Battery high",
  restingHr: "Resting HR",
  stress: "Average stress",
  readiness: "Training readiness",
  recoveryHours: "Recovery time",
  acuteLoad: "Acute load",
};
const extraLabels: Partial<Record<keyof RecoveryDay, string>> = {
  deepMinutes: "Deep sleep",
  lightMinutes: "Light sleep",
  remMinutes: "REM sleep",
  awakeMinutes: "Awake",
  napMinutes: "Naps",
  sleepNeedMinutes: "Sleep need",
  sleepNeedBaselineMinutes: "Sleep baseline",
  sleepStress: "Sleep stress",
  sleepAvgHr: "Sleep avg HR",
  avgSpo2: "Avg SpO2",
  lowestSpo2: "Lowest SpO2",
  avgRespiration: "Respiration",
  batteryChange: "Battery change",
  hrvStatus: "HRV status",
  hrvWeeklyAvg: "HRV weekly avg",
  hrvHigh: "HRV 5 min high",
  hrvMin: "HRV min",
  hrvMax: "HRV max",
  batteryLow: "Body Battery low",
  batteryMorning: "Battery morning",
  batteryEvening: "Battery evening",
  maxStress: "Max stress",
};
type Metric = keyof typeof labels;
const metrics = Object.keys(labels) as Metric[];
const extraMetrics = Object.keys(extraLabels) as (keyof RecoveryDay)[];
const timeMetrics = new Set<keyof RecoveryDay>([
  "sleepMinutes",
  "deepMinutes",
  "lightMinutes",
  "remMinutes",
  "awakeMinutes",
  "napMinutes",
  "sleepNeedMinutes",
  "sleepNeedBaselineMinutes",
]);
const units: Partial<Record<keyof RecoveryDay, string>> = {
  hrv: " ms",
  hrvWeeklyAvg: " ms",
  hrvHigh: " ms",
  hrvMin: " ms",
  hrvMax: " ms",
  restingHr: " bpm",
  sleepAvgHr: " bpm",
  recoveryHours: " h",
  avgSpo2: "%",
  lowestSpo2: "%",
  avgRespiration: " brpm",
};
const figure = (metric: keyof RecoveryDay, value: number | string) =>
  typeof value === "string"
    ? value
    : timeMetrics.has(metric)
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
      <p className="note">Device summaries only. Manual logs are separate.</p>
      {result.days.map((d, i) => (
        <details key={d.day} open={!i}>
          <summary>{heading(d)}</summary>
          <DayReadings day={d} />
        </details>
      ))}
    </>
  );
}
function DayReadings({ day: d }: { day: RecoveryDay }) {
  return (
    <div className="recoveryDay">
      <dl>
        {metrics.map((k) => {
          const value = d[k];
          return (
            <div key={k}>
              <dt>{labels[k]}</dt>
              <dd className={value === null ? "missing" : undefined}>
                {value === null ? "Not recorded" : figure(k, value)}
              </dd>
            </div>
          );
        })}
        {extraMetrics.map((k) => {
          const value = d[k];
          if (value === undefined || value === null || Array.isArray(value))
            return null;
          return (
            <div key={k}>
              <dt>{extraLabels[k]}</dt>
              <dd>{figure(k, value)}</dd>
            </div>
          );
        })}
      </dl>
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
