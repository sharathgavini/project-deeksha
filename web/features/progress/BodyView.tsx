import { useState } from "react";
import type { Item } from "../../../src/contracts/plan.ts";
import { daysBetween, shift, shortDate, monday } from "../../shared/dates.ts";
import { period, together, useHistory } from "../../shared/history.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Loaded } from "../../ui/Loaded.tsx";
import { exercises, rehabSessions } from "../health/sessions.ts";
import {
  compareBody,
  fields,
  reading,
  weeklyBlocks,
  type Reading,
} from "./body.ts";
import BodyMap from "./BodyMap.tsx";
import "./body.css";

type Props = Pick<Track, "records" | "busy" | "error"> & {
  items: Item[];
  today: string;
  end: string;
  edit: (d: string) => void;
  schedule: (rows: Item[], done: () => void) => void;
};
function reminderCount(n: number) {
  return n === 0
    ? "Already scheduled"
    : n === 1
      ? "1 block scheduled"
      : n + " blocks scheduled";
}
function Schedule({ items, today, schedule, busy, error }: Props) {
  const [message, set] = useState("");
  return (
    <details>
      <summary>Schedule weekly check-ins</summary>
      <form
        onChange={() => set("")}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const rows = weeklyBlocks(
            items,
            String(data.get("start")),
            String(data.get("time")),
            Number(data.get("weeks")),
          );
          const done = () => set(reminderCount(rows.length));
          if (rows.length) schedule(rows, done);
          else done();
        }}
      >
        <div className="body-grid">
          <label>
            First check-in
            <input
              name="start"
              type="date"
              required
              min={today}
              defaultValue={today}
            />
          </label>
          <label>
            Time
            <input name="time" type="time" required defaultValue="08:00" />
          </label>
          <label>
            Weeks
            <input
              name="weeks"
              type="number"
              required
              min="1"
              max="12"
              defaultValue="4"
            />
          </label>
        </div>
        <p>
          Ten minutes each week in Planner. Existing check-ins stay in place.
        </p>
        <button disabled={busy}>Schedule blocks</button>
        <p role="status">{message}</p>
        {error && <p role="alert">{error}</p>}
      </form>
    </details>
  );
}
function display(n: number | null, unit: string, signed = false) {
  return n === null
    ? "Missing"
    : (n < 0 ? "−" : signed && n > 0 ? "+" : "") +
        Number(Math.abs(n).toFixed(2)) +
        " " +
        unit;
}
// Only load the two matched seven-day windows, even for comparisons years apart.
function windowFor(d: string) {
  return period(["review", "agenda", "training", "food"], shift(d, -6), d);
}
function coverage({ records, items, today }: Props, end: string) {
  const from = shift(end, -6);
  const within = (d: string) => d >= from && d <= end;
  const live = records.filter(active);
  const days = (ds: string[]) => new Set(ds.filter(within)).size;
  const sleep = children(live, "sleep")
    .map((x) => x.body)
    .filter((b) => within(b.day) && b.minutes !== null);
  const nights = days(sleep.map((s) => s.day));
  const gym = exercises(records, "Gym").flatMap((e) =>
    e.sessions.map((s) => s[0].body.day),
  );
  const rehab = rehabSessions(records, items, today).filter((x) =>
    within(x.day),
  );
  const meals = children(live, "food").map((x) => x.body.day);
  return [
    days(meals) + "/7 days",
    days([...gym, ...children(live, "ride").map((x) => x.body.day)]) +
      "/7 days",
    rehab.length
      ? rehab.filter((r) => r.status === "Done").length +
        "/" +
        rehab.length +
        " done"
      : "None scheduled",
    nights
      ? Math.round(
          sleep.reduce((sum, b) => sum + (b.minutes ?? 0), 0) / nights,
        ) +
        " min · " +
        nights +
        "/7"
      : "Missing",
  ];
}
export default function BodyView(props: Props) {
  const { end, today, records, edit } = props;
  const checks = children(records, "checkin")
    .filter(active)
    .map((c) => c.body)
    .filter((b) => fields.some((k) => reading(b, k) !== null))
    .sort((a, b) => a.day.localeCompare(b.day));
  const recent = checks.filter(
    (b) => b.day <= end && daysBetween(b.day, end) < 56,
  );
  const [metric, setMetric] = useState<(typeof fields)[number]>("kg");
  const [from, setFrom] = useState(recent[0]?.day ?? shift(end, -7));
  const [to, setTo] = useState(recent.at(-1)?.day ?? end);
  const loaded = together(
    useHistory(windowFor(from)),
    useHistory(windowFor(to)),
  );
  const a = checks.find((b) => b.day === from),
    b = checks.find((c) => c.day === to);
  const pick = (
    label: string,
    d: string,
    set: (v: string) => void,
    min: string,
    max: string,
  ) => (
    <label>
      {label}
      <input
        type="date"
        min={min}
        max={max}
        value={d}
        onChange={(e) => {
          if (e.target.validity.valid && e.target.value) set(e.target.value);
        }}
      />
    </label>
  );
  return (
    <section className="body-view">
      <h2>Body measurements</h2>
      <Schedule {...props} />
      <p>Recent readings · choose a date to compare with your baseline.</p>
      <label>
        Trend
        <select
          value={metric}
          onChange={(e) =>
            setMetric(fields.find((k) => k === e.target.value) ?? "kg")
          }
        >
          {fields.map((k) => (
            <option key={k} value={k}>
              {k === "kg" ? "Weight" : k}
            </option>
          ))}
        </select>
      </label>
      <div className="body-dates">
        {recent.map((c) => (
          <button
            key={c.day}
            aria-pressed={to === c.day}
            onClick={() => {
              if (c.day < from) setFrom(c.day);
              setTo(c.day);
            }}
          >
            {shortDate(c.day)} ·{" "}
            {display(reading(c, metric), metric === "kg" ? "kg" : "cm")}
          </button>
        ))}
      </div>
      <div className="body-grid">
        {pick("Baseline", from, setFrom, "2000-01-07", to)}
        {pick("Compare with", to, setTo, from, today)}
      </div>
      <Loaded {...loaded}>
        <div className="body-grid">
          <button onClick={() => edit(from)}>
            {a ? "Edit" : "Add"} baseline
          </button>
          <button onClick={() => edit(to)}>{b ? "Edit" : "Add"} reading</button>
        </div>
        {daysBetween(from, to) > 7 && (
          <p>{daysBetween(from, to)} days apart · gaps are left blank.</p>
        )}
        <Comparison a={a} b={b} />
        <details>
          <summary>
            Eight-week trend · {metric === "kg" ? "weight" : metric}
          </summary>
          <table aria-label="Weekly trend">
            <thead>
              <tr>
                <th>Week of</th>
                <th>Latest reading</th>
                <th>From baseline</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 8 }, (_, i) => {
                const start = shift(monday(end), 7 * (i - 7));
                const last = recent
                  .filter(
                    (c) =>
                      monday(c.day) === start && reading(c, metric) !== null,
                  )
                  .at(-1);
                const unit = metric === "kg" ? "kg" : "cm";
                return (
                  <tr key={start}>
                    <th>{shortDate(start)}</th>
                    <td>{display(reading(last, metric), unit)}</td>
                    <td>{display(compareBody(a, last, metric), unit, true)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </details>
        <h3>Seven days ending on each date</h3>
        <p>
          Coverage reflects recorded activity. Missing logs can affect
          comparisons.
        </p>
        <table aria-label="Habit coverage">
          <thead>
            <tr>
              <th>Logged</th>
              <th>{shortDate(from)}</th>
              <th>{shortDate(to)}</th>
            </tr>
          </thead>
          <tbody>
            {(() => {
              const left = coverage(props, from),
                right = coverage(props, to);
              return ["Food", "Gym or ride", "Rehab", "Sleep per night"].map(
                (label, i) => (
                  <tr key={label}>
                    <th>{label}</th>
                    <td>{left[i]}</td>
                    <td>{right[i]}</td>
                  </tr>
                ),
              );
            })()}
          </tbody>
        </table>
      </Loaded>
    </section>
  );
}
function Comparison({ a, b }: { a?: Reading; b?: Reading }) {
  return (
    <>
      <table aria-label="Measurement changes">
        <thead>
          <tr>
            <th>Measure</th>
            <th>Baseline</th>
            <th>Selected</th>
            <th>Change</th>
          </tr>
        </thead>
        <tbody>
          {fields.map((k) => {
            const u = k === "kg" ? "kg" : "cm";
            return (
              <tr key={k}>
                <th>{k === "kg" ? "Weight" : k}</th>
                <td>{display(reading(a, k), u)}</td>
                <td>{display(reading(b, k), u)}</td>
                <td>{display(compareBody(a, b, k), u, true)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {a && b && a.day !== b.day && <BodyMap key={a.day + b.day} a={a} b={b} />}
    </>
  );
}
