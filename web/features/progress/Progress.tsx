import { useMemo, useRef, useState } from "react";
import { templates, type Data } from "../../../src/planTypes.ts";
import { measures, type Measure, type Rec } from "../../../src/trackTypes.ts";
import { day, monday, shift, shortDate } from "../../shared/dates.ts";
import { active, children, type Track } from "../../shared/records.ts";
import { Drawer } from "../../ui/Drawer.tsx";
import { Icon } from "../../ui/Icon.tsx";
import {
  Long,
  Pick,
  RecordForm,
  Text,
  numberOrNull,
} from "../../ui/RecordForm.tsx";
import { goalProgress, goalUnit } from "../health/goalProgress.ts";
import {
  compareWeeks,
  format,
  fraction,
  metrics,
  report,
  type Report,
} from "./progressMetrics.ts";
import "../../ui/records.css";
import "./progress.css";

type Goal = Rec<"milestone">;
const names = { sleep: "Moon", learning: "Learn", creative: "Create" };
const title = (k: Measure) => metrics[k][0];
const signed = (v: number) => (v > 0 ? "+" + v : String(v).replace("-", "−"));
function delta(r: Report, k: Measure) {
  const a = r.now[k],
    b = r.previous[k];
  if (a.value === null || b.value === null || a.missing || b.missing)
    return "—";
  const by = Number((a.value - b.value).toFixed(1));
  return by === 0
    ? "Same"
    : signed(by) +
        (metrics[k][2] === "%"
          ? " pts"
          : metrics[k][2]
            ? " " + metrics[k][2]
            : "");
}
function Label({ k }: { k: Measure }) {
  return (
    <span className="pg-name">
      <Icon
        name={
          k === "sleep" || k === "learning" || k === "creative"
            ? names[k]
            : title(k)
        }
      />
      <span>
        {title(k)}
        <small>{metrics[k][1]}</small>
      </span>
    </span>
  );
}

function Trend({
  r,
  k,
  range = 8,
  small = false,
}: {
  r: Report;
  k: Measure;
  range?: number;
  small?: boolean;
}) {
  const series = r.weeks.slice(-range).map((w) => w[k].value);
  const values = series.filter((v) => v !== null);
  if (!values.length)
    return small ? <span>—</span> : <p className="pg-empty">{metrics[k][4]}</p>;
  const lo = Math.min(...values),
    hi = Math.max(...values);
  const step = Math.max(metrics[k][3], hi - lo) / 4;
  const min = Math.max(0, lo - (step * 4 - hi + lo) / 2);
  const x = (i: number) =>
    small ? 4 + (i * 119) / (range - 1) : 9 + (i * 391) / (range - 1);
  const y = (n: number) =>
    small
      ? 27 - ((n - min) * 21) / (4 * step)
      : 152 - ((n - min) * 129) / (4 * step);
  const d = series
    .map((n, i) =>
      n === null
        ? ""
        : (i && series[i - 1] !== null ? "L" : "M") + x(i) + " " + y(n),
    )
    .join(" ");
  return (
    <svg
      className={small ? "pg-spark" : "pg-chart"}
      viewBox={small ? "0 0 128 33" : "0 0 480 194"}
      role="img"
      aria-label={
        title(k) +
        " weekly trend, " +
        series.map((n) => (n === null ? "missing" : format(k, n))).join(", ")
      }
    >
      {!small &&
        [0, 1, 2, 3, 4].map((i) => {
          const n = min + step * i;
          return (
            <g key={i}>
              <path
                d={"M9 " + y(n) + "H402"}
                stroke="var(--line)"
                strokeDasharray="3 4"
              />
              <text x="478" y={y(n) + 4} textAnchor="end">
                {k === "sleep"
                  ? format(k, Math.round(n))
                  : Number(n.toFixed(1))}
              </text>
            </g>
          );
        })}
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth={small ? 1.65 : 2.5}
        strokeLinejoin="round"
      />
      {series.map((v, i) => {
        const date =
          i === range - 1 ? r.end : shift(r.starts[8 - range + i], 6);
        return (
          <g key={i}>
            {v !== null && (
              <circle
                cx={x(i)}
                cy={y(v)}
                r={i === range - 1 ? (small ? 3 : 5) : small ? 1.3 : 3.5}
                stroke="currentColor"
                strokeWidth={small ? 0 : 2}
                fill={
                  small || i === range - 1 ? "currentColor" : "var(--paper)"
                }
              >
                <title>
                  {shortDate(date)} · {format(k, v)}
                </title>
              </circle>
            )}
            {!small && (range === 4 || [0, 2, 4, 7].includes(i)) && (
              <text
                x={x(i)}
                y="182"
                textAnchor={
                  i === 0 ? "start" : i === range - 1 ? "end" : "middle"
                }
              >
                {shortDate(date).split(" ").slice(0, 2).join(" ")}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function GoalBar({ goal, value }: { goal: Goal; value: number | null }) {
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
            ? (metrics[k][2] === "%" ? left + " pts" : format(k, left)) +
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
const tabs = ["Overview", "Goals", "Patterns", "Review"] as const;
type Tab = (typeof tabs)[number];
type Props = Track &
  Pick<Data, "items" | "modes"> & { entriesOpen: () => void };
type Panel = "records" | "checkin" | "goal" | "reflection";
export default function Progress({
  entriesOpen,
  items,
  modes,
  records,
  save,
  busy,
  error,
}: Props) {
  const today = day();
  const [week, setWeek] = useState(monday(today));
  const end = shift(week, 6) > today ? today : shift(week, 6);
  const [date, setDate] = useState(end);
  const [tab, setTab] = useState<Tab>("Overview");
  const [k, pick] = useState<Measure>("weight");
  const [range, zoom] = useState(8);
  const [exercise, choose] = useState("");
  const [inspect, expand] = useState(false);
  const [panel, open] = useState<Panel>();
  const area = useRef<HTMLDivElement>(null);
  const goals = children(records, "milestone").filter(active);
  const strength = goals.find((g) => g.body.metric === "strength");
  const r = useMemo(
    () =>
      report(records, items, modes, end, exercise || strength?.body.exercise),
    [records, items, modes, end, exercise, strength],
  );
  const goalFor = (m: Measure) =>
    goals.find(
      (g) =>
        g.body.metric === m &&
        (m !== "strength" || g.body.exercise === r.lift?.item),
    );
  const goal = goalFor(k);
  const current = r.now[k];
  const point = (g: Goal) => {
    const { metric, from, exercise } = g.body;
    if (from > end) return null;
    const src =
      metric === "strength" && exercise !== r.lift?.item
        ? report(records, items, modes, end, exercise)
        : r;
    const p = from > week ? src.aggregate(from, end)[metric] : src.now[metric];
    return p.missing ? null : p.value;
  };
  const checks = children(records, "checkin").filter(active);
  const check = checks.find((c) => c.body.day === date);
  const reflection = children(records, "reflection").find(
    (c) => c.body.day === week,
  );
  const close = () => open(undefined);
  const form = { busy, error, cancel: close, heading: false };
  const entries = items.filter((i) => i.date >= week && i.date <= end);
  function show(m: Measure) {
    pick(m);
    expand(true);
    setTab("Overview");
    requestAnimationFrame(() => {
      if (window.innerWidth <= 1000) {
        area.current?.focus();
        area.current?.scrollIntoView({ block: "start" });
      } else if (
        tab !== "Overview" ||
        area.current!.getBoundingClientRect().top < 0
      )
        window.scrollTo(0, 0);
    });
  }
  const state = (m: Measure) => {
    const g = goalFor(m);
    return compareWeeks(
      r,
      m,
      g && g.body.from <= shift(week, -7) ? g.body.target : undefined,
      g?.body.start,
    );
  };
  function describe(m: Measure) {
    const p = r.now[m],
      b = r.previous[m];
    if (p.value === null) return metrics[m][4];
    if (p.missing)
      return p.coverage + ". Change is hidden until missing values are logged.";
    if (b.value === null || b.missing)
      return "No comparable result for the same days last week.";
    return (
      format(m, p.value) +
      " this week, compared with " +
      format(m, b.value) +
      " for the same days last week." +
      (state(m) === "Reduced week" ? " Includes reduced days." : "")
    );
  }
  const days = Math.round((Date.parse(end) - Date.parse(week)) / 86400000) + 1;
  const selected = measures.filter((m) => r.now[m].value !== null);
  const improved = selected.filter((m) => state(m) === "Improved");
  const away = selected.filter((m) => state(m) === "Further away");
  const early = r.now.learning.rows.filter(
    (row) => /^\d\d:/.test(row.text) && row.text.slice(0, 5) < "12:00",
  );
  const late = r.now.learning.rows.filter(
    (row) => /^\d\d:/.test(row.text) && row.text.slice(0, 5) >= "18:00",
  );
  const stats = (rows: typeof early) =>
    rows.filter((row) => row.v === 1).length + " of " + rows.length;
  const nights = r.now.sleep.rows;
  const short = nights.filter((row) => row.v !== null && row.v < 420);
  const lateDays = new Set(
    checks
      .filter((c) => c.body.dayType === "Late meetings")
      .map((c) => c.body.day),
  );
  const afterLate = short.filter((row) =>
    lateDays.has(shift(row.day, -1)),
  ).length;
  const facts: Partial<Record<Measure, string>> = {
    sleep: nights.length
      ? short.length +
        " of " +
        nights.length +
        " nights under 7 hours." +
        (afterLate
          ? " " + afterLate + " followed days marked Late meetings."
          : "")
      : undefined,
    learning:
      early.length && late.length
        ? "Correct before noon on " +
          stats(early) +
          " recalls and after 6 pm on " +
          stats(late) +
          "."
        : undefined,
    rehab: r.now.rehab.rows.length
      ? r.now.rehab.rows.filter((row) => row.text.startsWith("Partial"))
          .length +
        " partial sessions and " +
        r.now.rehab.missing +
        " without a log."
      : undefined,
    protein:
      r.now.protein.value !== null
        ? "Only days marked fully logged with complete protein values and a target count."
        : undefined,
    weight:
      r.now.weight.value !== null
        ? r.now.weight.rows.length +
          " of " +
          days +
          " days recorded. Each day contributes one reading."
        : undefined,
  };
  const selectTab = (t: Tab) => {
    setTab(t);
    expand(false);
    window.scrollTo(0, 0);
  };
  const weeklyNote = {
    week,
    end,
    minimum: r.minimum,
    recovery: r.recovery,
    metrics: r.now,
    previous: r.previous,
    goals: goals.map((g) => ({ ...g.body, actual: point(g) })),
    agenda: entries.map(({ title, status, date, timing }) => ({
      title,
      status,
      date,
      timing,
    })),
    reflection: reflection?.body.note ?? "",
  };
  const heat = (m: Measure, v: number | null) => {
    if (v === null) return 0;
    const a = r.weeks.flatMap((w) =>
      w[m].value === null ? [] : [w[m].value!],
    );
    const g = goalFor(m)?.body;
    const descending = g ? g.target < g.start : false;
    return (
      1 +
      Math.round(
        (5 * (descending ? Math.max(...a) - v : v - Math.min(...a))) /
          Math.max(metrics[m][3], Math.max(...a) - Math.min(...a)),
      )
    );
  };
  return (
    <div className="pg">
      <div className="pg-tabs">
        {tabs.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => selectTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="pg-strip">
        <div className="pg-date">
          <button
            aria-label="Previous progress week"
            onClick={() => setWeek(shift(week, -7))}
          >
            ‹
          </button>
          {shortDate(week)} – {shortDate(end)}
          <button
            aria-label="Next progress week"
            disabled={end === today}
            onClick={() => setWeek(shift(week, 7))}
          >
            ›
          </button>
        </div>
        <small>
          {selected.length} of {measures.length} areas logged ·{" "}
          {improved.length} closer to goal · {away.length} further away ·{" "}
          {r.minimum} minimum · {r.recovery} recovery
        </small>
        <button
          onClick={() => {
            setDate(end);
            open("checkin");
          }}
        >
          + Daily check-in
        </button>
      </div>
      {tab === "Overview" && (
        <div className={"pg-split " + (inspect ? "pg-inspect" : "")}>
          <div className="pg-table">
            <div className="pg-row pg-head">
              <span>Area</span>
              <span>8 weeks</span>
              <span>Current</span>
              <span>Change</span>
            </div>
            {measures.map((m) => (
              <button
                key={m}
                className="pg-row"
                aria-pressed={k === m}
                onClick={() => show(m)}
              >
                <Label k={m} />
                <Trend r={r} k={m} small />
                <b>
                  {format(m, r.now[m].value)}
                  {r.now[m].missing > 0 ? "*" : ""}
                </b>
                <span>{delta(r, m)}</span>
                <span aria-hidden="true">›</span>
              </button>
            ))}
            <small>
              Change compares the same weekdays. A dash means missing data. *
              Partial coverage.
            </small>
          </div>
          <div ref={area} tabIndex={-1} className="pg-lens">
            <button
              className="pg-back"
              onClick={() => {
                expand(false);
                window.scrollTo(0, 0);
              }}
            >
              ‹ All areas
            </button>
            <div className="pg-flex">
              <h2>{title(k)}</h2>
              <div>
                {[4, 8].map((n) => (
                  <button
                    key={n}
                    aria-pressed={range === n}
                    onClick={() => zoom(n)}
                  >
                    {n}W
                  </button>
                ))}
              </div>
            </div>
            {k === "strength" && r.lifts.length > 0 ? (
              <select
                aria-label="Exercise"
                value={r.lift?.item ?? ""}
                onChange={(e) => choose(e.target.value)}
              >
                {r.lifts.map((l) => (
                  <option key={l.item} value={l.item}>
                    {l.title}
                  </option>
                ))}
              </select>
            ) : (
              <small>{metrics[k][1]}</small>
            )}
            <div className="pg-num">
              {format(k, current.value)}{" "}
              <small>
                {delta(r, k) === "—"
                  ? "Not enough data"
                  : delta(r, k) + " vs last week"}
              </small>
            </div>
            <Trend r={r} k={k} range={range} />
            <small>
              {current.coverage} · {shortDate(week)} – {shortDate(end)}
            </small>
            <section>
              {goal && <GoalBar goal={goal} value={point(goal)} />}
              <button
                disabled={k === "strength" && !r.lift}
                onClick={() => open("goal")}
              >
                {goal ? "Edit goal" : "+ Set progress goal"}
              </button>
            </section>
            <div className="pg-kicker">This week</div>
            <h3>{state(k)}</h3>
            <p>
              {describe(k)} {facts[k]}
            </p>
            <div className="pg-flex">
              <button onClick={() => open("records")}>View records ↗</button>
              <button onClick={() => selectTab("Review")}>
                Weekly review ›
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === "Goals" && (
        <>
          <h2>Progress goals</h2>
          <p>
            Choose an area in Overview to set its starting point, target and
            date.
          </p>
          {!goals.length && (
            <button onClick={() => selectTab("Overview")}>
              Choose an area ›
            </button>
          )}
          {goals.map((g) => {
            const m = g.body.metric;
            return (
              <button
                className="pg-grow"
                key={g.id}
                onClick={() => {
                  if (m === "strength") choose(g.body.exercise);
                  show(m);
                }}
              >
                <div>
                  <Label k={m} />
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
              const { actual, missing } = goalProgress(g, records, end);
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
      )}
      {tab === "Patterns" && (
        <>
          <h2>Eight weeks in view</h2>
          <div className="pg-flex pg-key">
            <p>
              Weeks ending on the dates below. Brighter orange means further
              toward the target, or a larger value if no goal is set.
            </p>
            <span aria-hidden="true">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <i key={n} data-heat={n} />
              ))}
            </span>
          </div>
          <div className="pg-heat pg-head">
            <span>Area</span>
            <div>
              {r.starts.map((s, i) => (
                <span key={s}>
                  {shortDate(i === 7 ? end : shift(s, 6))
                    .split(" ")
                    .slice(0, 2)
                    .join(" ")}
                </span>
              ))}
            </div>
            <span>Change</span>
          </div>
          {measures.map((m) => (
            <button className="pg-heat" key={m} onClick={() => show(m)}>
              <Label k={m} />
              <div>
                {r.weeks.map((w, i) => (
                  <span
                    key={i}
                    data-heat={heat(m, w[m].value)}
                    title={w[m].coverage}
                  >
                    {w[m].value === null
                      ? "—"
                      : m === "sleep"
                        ? format(m, w[m].value)
                            .replace("h ", ":")
                            .replace("m", "")
                        : w[m].value}
                    {w[m].missing > 0 ? "*" : ""}
                  </span>
                ))}
              </div>
              <span>{delta(r, m)}</span>
            </button>
          ))}
          <p>
            Each row uses its own scale. Weight and strength in kg, distance in
            km, sleep in hours and minutes, focus and creative work in hours.
            Rehab, nutrition, recall and project progress are percentages. *
            Partial coverage. A dash means missing.{" "}
            {days < 7 ? "The last week is still in progress." : ""}
          </p>
        </>
      )}
      {tab === "Review" && (
        <>
          <div className="pg-flex">
            <h2>Week in review</h2>
            <button
              onClick={() => {
                const a = document.createElement("a");
                a.href = URL.createObjectURL(
                  new Blob([JSON.stringify(weeklyNote, null, 2)], {
                    type: "application/json",
                  }),
                );
                a.download = "progress-" + week + ".json";
                a.click();
                URL.revokeObjectURL(a.href);
              }}
            >
              Export week
            </button>
          </div>
          <p>
            {days - r.minimum - r.recovery} normal days · {r.minimum} minimum ·{" "}
            {r.recovery} recovery. Comparing with {shortDate(shift(week, -7))} –{" "}
            {shortDate(shift(end, -7))}.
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
                          {format(m, r.now[m].value)} · {delta(r, m)}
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
                    (i.timing.actual ?? "—") +
                    " / " +
                    i.timing.minutes +
                    " min"}
              </p>
            ))}
          </details>
          <button onClick={entriesOpen}>Open current week entries ›</button>
          <h3>What would you like to try next week?</h3>
          <p className="pg-note">{reflection?.body.note}</p>
          <button onClick={() => open("reflection")}>
            {reflection?.body.note ? "Edit reflection" : "+ Add reflection"}
          </button>
        </>
      )}
      {(tab === "Overview" || tab === "Patterns") && (
        <div className="pg-insights">
          {(["protein", "sleep", "learning"] as const).map((m) => (
            <button key={m} onClick={() => show(m)}>
              <span className="pg-kicker">{title(m)}</span>
              <h3>
                {r.now[m].value === null
                  ? "Not enough data"
                  : r.now[m].coverage}
              </h3>
              <p>{facts[m] ?? describe(m)}</p>
            </button>
          ))}
        </div>
      )}
      {panel && (
        <Drawer
          title={
            panel === "records"
              ? title(k)
              : panel === "checkin"
                ? "Daily check-in"
                : panel === "reflection"
                  ? "Weekly reflection"
                  : title(k) + " goal"
          }
          subtitle={shortDate(week) + " – " + shortDate(end)}
          onClose={close}
        >
          {panel === "records" ? (
            r.weeks
              .slice(-range)
              .reverse()
              .map((w, i) => (
                <section key={i}>
                  <h3>
                    Week of {shortDate(r.starts[7 - i])} ·{" "}
                    {format(k, w[k].value)}
                  </h3>
                  {!w[k].rows.length && <p>No records</p>}
                  {w[k].rows.map((row, j) => (
                    <p key={j}>
                      {shortDate(row.day)} · {row.text}
                    </p>
                  ))}
                </section>
              ))
          ) : panel === "reflection" ? (
            <RecordForm
              {...form}
              title="Weekly reflection"
              submit={(v) =>
                save(
                  [
                    {
                      kind: "reflection",
                      id: "reflection-" + week,
                      parent: null,
                      archived: false,
                      body: { day: week, note: v("note") },
                    },
                  ],
                  close,
                )
              }
            >
              <Long
                name="note"
                label="What would you like to try next week?"
                value={reflection?.body.note}
              />
            </RecordForm>
          ) : panel === "checkin" ? (
            <>
              <label>
                Check-in date
                <input
                  type="date"
                  max={today}
                  value={date}
                  onChange={(e) => {
                    if (e.target.value && e.target.validity.valid)
                      setDate(e.target.value);
                  }}
                />
              </label>
              <RecordForm
                key={date}
                {...form}
                title="Daily check-in"
                submit={(v) =>
                  save(
                    [
                      {
                        kind: "checkin",
                        id: "checkin-" + date,
                        parent: null,
                        archived: false,
                        body: {
                          day: date,
                          kg: numberOrNull(v("kg")),
                          life: numberOrNull(v("life")),
                          foodComplete: v("food") === "Yes",
                          dayType: v("type"),
                        },
                      },
                    ],
                    close,
                  )
                }
              >
                <Text
                  label="Weight (kg)"
                  name="kg"
                  type="number"
                  step="any"
                  min="0.01"
                  max="1000"
                  value={check?.body.kg}
                />
                <Text
                  label="Personal project complete (%)"
                  name="life"
                  type="number"
                  step="any"
                  min="0"
                  max="100"
                  value={check?.body.life}
                />
                <Pick
                  label="Food fully logged"
                  name="food"
                  options={["No", "Yes"]}
                  value={check?.body.foodComplete ? "Yes" : "No"}
                />
                <Pick
                  label="Day type"
                  name="type"
                  options={["", ...templates]}
                  value={check?.body.dayType}
                />
                <p>
                  Leave unknown readings blank. A complete food day needs a
                  protein target and protein for every logged food.
                </p>
              </RecordForm>
            </>
          ) : (
            <RecordForm
              {...form}
              title="Progress goal"
              submit={(v) => {
                const start = Number(v("start")),
                  target = Number(v("target"));
                if (start === target || v("from") > v("due"))
                  throw Error(
                    "Choose different values and a target date on or after the start.",
                  );
                save(
                  [
                    {
                      kind: "milestone",
                      id: goal?.id ?? crypto.randomUUID(),
                      parent: null,
                      archived: false,
                      body: {
                        metric: k,
                        start,
                        target,
                        from: v("from"),
                        due: v("due"),
                        exercise: k === "strength" ? (r.lift?.item ?? "") : "",
                      },
                    },
                  ],
                  close,
                );
              }}
            >
              <p>
                {k === "strength" ? r.lift?.title : metrics[k][1]} ·{" "}
                {metrics[k][2] || "applications"} per weekly result
              </p>
              {["start", "target"].map((field, i) => (
                <Text
                  key={field}
                  label={i ? "Target" : "Starting value"}
                  name={field}
                  type="number"
                  step="any"
                  required
                  min="0"
                  max={metrics[k][2] === "%" ? "100" : "100000"}
                  value={
                    i ? goal?.body.target : (goal?.body.start ?? current.value)
                  }
                />
              ))}
              <Text
                type="date"
                required
                name="from"
                label="From"
                value={goal?.body.from ?? week}
              />
              <Text
                type="date"
                required
                name="due"
                label="Target date"
                value={goal?.body.due ?? shift(week, 84)}
              />
              {goal && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => save([{ ...goal, archived: true }], close)}
                >
                  Archive goal
                </button>
              )}
            </RecordForm>
          )}
        </Drawer>
      )}
    </div>
  );
}
