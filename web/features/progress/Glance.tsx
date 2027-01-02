import { useEffect, useMemo, useState, type ReactNode } from "react";
import type {
  GarminCyclingDay,
  GarminCyclingHistory,
} from "../../../src/contracts/garmin.ts";
import type { Data } from "../../../src/contracts/plan.ts";
import type { Measure } from "../../../src/contracts/progress.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { day, monday, shift, shortDate } from "../../shared/dates.ts";
import { period, useHistory } from "../../shared/history.ts";
import { curve } from "../../ui/motion/curve.ts";
import { format, fraction, report, type Report } from "./progressMetrics.ts";
import { delta, title } from "./progressText.ts";
import { goalsIn } from "./weekProgress.ts";
import "./glance.css";

const kept: Measure[] = ["learning", "rehab", "protein"];

// Eight weeks as bars, the running one in front. A week without a value is a
// short dash and never a bar of no height.
function Bars({ r, k }: { r: Report; k: Measure }) {
  const values = r.weeks.map((w) => w[k].value);
  const top = Math.max(1, ...values.map((v) => v ?? 0));
  return (
    <svg
      className="glanceChart"
      viewBox="0 0 160 56"
      role="img"
      aria-label={
        title(k) +
        ", last 8 weeks: " +
        values.map((v) => (v === null ? "missing" : format(k, v))).join(", ")
      }
    >
      {values.map((v, i) =>
        v === null ? (
          <path
            key={i}
            d={`M${i * 20 + 7} 54h8`}
            stroke="var(--muted)"
            strokeWidth="1.5"
          />
        ) : (
          <rect
            key={i}
            x={i * 20 + 3}
            y={55 - Math.max(2, (v / top) * 52)}
            width="14"
            height={Math.max(2, (v / top) * 52)}
            className="glanceBar"
            style={{ animationDelay: i * 30 + "ms" }}
            rx="5"
            fill="currentColor"
            opacity={i === values.length - 1 ? 1 : 0.5}
          />
        ),
      )}
    </svg>
  );
}

// Weekly weight, with the goal as a dotted line.
function Line({ r, goal }: { r: Report; goal?: number }) {
  const values = r.weeks.map((w) => w.weight.value);
  const known = values.flatMap((v, i) => (v === null ? [] : [{ v, i }]));
  const all = [...known.map((p) => p.v), ...(goal === undefined ? [] : [goal])];
  const low = Math.min(...all);
  const span = Math.max(3, Math.max(...all) - low);
  const x = (i: number) => 4 + i * 44.5;
  const y = (v: number) => 74 - ((v - low) / span) * 66;
  return (
    <svg
      className="glanceChart"
      viewBox="0 0 320 82"
      role="img"
      aria-label={
        "Body weight, last 8 weeks: " +
        values
          .map((v) => (v === null ? "missing" : format("weight", v)))
          .join(", ")
      }
    >
      {goal !== undefined && (
        <path
          d={`M0 ${y(goal)}H320`}
          stroke="var(--mint)"
          strokeWidth="1.5"
          strokeDasharray="2 5"
          strokeLinecap="round"
        />
      )}
      {curve(
        values.map((v, i) => (v === null ? null : { x: x(i), y: y(v) })),
      ).map((run) => (
        <path
          key={run.from.x}
          className="glanceLine"
          d={run.line + (run.single ? "h.01" : "")}
          pathLength="1"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {known.length > 0 && (
        <circle
          cx={x(known.at(-1)!.i)}
          cy={y(known.at(-1)!.v)}
          r="4.5"
          fill="currentColor"
        />
      )}
    </svg>
  );
}

// The week in four cards, with the figures of Progress.
export default function Glance({
  records,
  items,
  modes,
  garminCycling,
  open,
}: Pick<Data, "items" | "modes"> & {
  records: Rec[];
  garminCycling: (start: string, end: string) => Promise<GarminCyclingHistory>;
  open: (screen: string) => void;
}) {
  const end = day();
  const from = shift(monday(end), -49);
  const [rides, setRides] = useState<GarminCyclingDay[]>([]);
  useEffect(() => {
    let alive = true;
    garminCycling(from, end)
      .then((res) => alive && setRides(res.days))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [garminCycling, from, end]);
  const { state } = useHistory(
    period(["agenda", "food", "training", "learning", "review"], from, end),
  );
  const r = useMemo(
    () =>
      report(records, items, modes, end, undefined, undefined, false, rides),
    [records, items, modes, end, rides],
  );
  if (state !== "ready") return null;
  const goal = goalsIn(records).find((g) => g.body.metric === "weight")?.body;
  const weight = r.now.weight.value;
  const share =
    goal && weight !== null ? fraction(goal.start, goal.target, weight) : null;
  // A card without a single value in eight weeks says nothing.
  const has = (k: Measure) => r.weeks.some((w) => w[k].value !== null);
  const keeps = kept.filter(has);
  if (!keeps.length && !(["sleep", "cycling", "weight"] as const).some(has))
    return null;
  const card = (
    k: Measure,
    about: string,
    screen: string,
    chart: ReactNode,
  ) => {
    if (!has(k)) return null;
    const { value } = r.now[k];
    const change = delta(r, k);
    return (
      <button
        className={"glanceCard " + k}
        aria-label={`${title(k)}: ${value === null ? "not logged this week" : format(k, value)}. Open ${screen}`}
        onClick={() => open(screen)}
      >
        <span className="glanceHead">
          {title(k)}
          {change && value !== null && (
            <i>{change === "Same" ? "Same" : change}</i>
          )}
        </span>
        <span
          className="glanceValue"
          data-missing={value === null || undefined}
        >
          {value === null ? "Not logged" : format(k, value)}
        </span>
        <span className="glanceAbout">{about}</span>
        {chart}
      </button>
    );
  };
  return (
    <section className="glance" aria-label="This week">
      {card("sleep", "A night, this week", "Health", <Bars r={r} k="sleep" />)}
      {card(
        "cycling",
        "Ridden this week",
        "Health",
        <Bars r={r} k="cycling" />,
      )}
      {card(
        "weight",
        goal
          ? `Goal ${format("weight", goal.target)} by ${shortDate(goal.due)}` +
              (share === null
                ? ""
                : " · " + Math.min(100, Math.max(0, share)) + "% there")
          : "Average this week",
        "Progress",
        <Line r={r} goal={goal?.target} />,
      )}
      {keeps.length > 0 && (
        <button className="glanceCard kept" onClick={() => open("Progress")}>
          <span className="glanceHead">Kept up this week</span>
          {keeps.map((k) => {
            const { value, coverage } = r.now[k];
            return (
              <span className="glanceRow" key={k}>
                <span>{title(k)}</span>
                <span className="glanceRail" aria-hidden="true">
                  <i style={{ width: (value ?? 0) + "%" }} />
                </span>
                <span>{value === null ? "No data" : value + "%"}</span>
                {value !== null && <small>{coverage}</small>}
              </span>
            );
          })}
        </button>
      )}
    </section>
  );
}
