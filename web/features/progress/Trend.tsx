import { useId, useState, type PointerEvent } from "react";
import type { Measure } from "../../../src/contracts/progress.ts";
import { shortDate } from "../../shared/dates.ts";
import { curve } from "../../ui/motion/curve.ts";
import { useGlide } from "../../ui/motion/useGlide.ts";
import { format, metrics, type Report } from "./progressMetrics.ts";
import { title } from "./progressText.ts";
import "./trend.css";

// What adds up over a week stands as bars, and what is measured as a line.
const sums: Measure[] = ["cycling", "focus", "creative", "career"];
const [W, H] = [360, 190];
const [left, right, top, bottom] = [6, 46, 34, 26];

/** A row's own small line, without words. */
function Spark({
  values,
  label,
}: {
  values: (number | null)[];
  label: string;
}) {
  const known = values.filter((v) => v !== null);
  if (!known.length) return <span />;
  const low = Math.min(...known);
  const span = Math.max(...known) - low || 1;
  const spots = values.map((v, i) =>
    v === null
      ? null
      : {
          x: 4 + (i * 119) / Math.max(1, values.length - 1),
          y: 27 - ((v - low) / span) * 21,
        },
  );
  const runs = curve(spots);
  const end = runs[runs.length - 1].to;
  return (
    <svg
      className="pg-spark"
      viewBox="0 0 128 33"
      role="img"
      aria-label={label}
    >
      {runs.map((run) => (
        <path
          key={run.from.x}
          d={run.line + (run.single ? "h.01" : "")}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      <circle cx={end.x} cy={end.y} r="3.4" fill="currentColor" />
    </svg>
  );
}

// A gap is a week without a value. A finger or the mouse reads each value.
export function Trend({
  r,
  k,
  range = r.weeks.length,
  small = false,
  target,
}: {
  r: Report;
  k: Measure;
  range?: number;
  small?: boolean;
  // Of a goal, as a line of its own.
  target?: number;
}) {
  const fill = useId();
  // Of this measure and range only.
  const view = k + range;
  const [at, pick] = useState<{ view: string; i: number }>();
  const picked = at?.view === view ? at.i : undefined;
  const slice = r.weeks.slice(-range);
  const series = slice.map((w) => w[k].value);
  const values = series.filter((v) => v !== null);
  const bars = sums.includes(k);
  const aims = target === undefined ? [] : [target];
  const lo = bars ? 0 : Math.min(...values, ...aims);
  const hi = Math.max(...values, ...aims);
  const span = Math.max(metrics[k].minimumSpan, hi - lo);
  const min = bars ? 0 : Math.max(0, lo - (span - hi + lo) / 2);
  const y = (v: number) => top + (1 - (v - min) / span) * (H - top - bottom);
  // The heights move, so that a new range or measure grows out of this one.
  const heights = useGlide(series.map((v) => (v === null ? null : y(v))));
  const label =
    title(k) +
    (r.monthly ? " monthly trend, " : " weekly trend, ") +
    series.map((v) => (v === null ? "missing" : format(k, v))).join(", ");
  if (small) return <Spark values={series} label={label} />;
  if (!values.length) return <p className="pg-empty">{metrics[k].hint}</p>;

  const wide = W - left - right;
  const slot = wide / series.length;
  const x = (i: number) =>
    bars
      ? left + slot * (i + 0.5)
      : left + 4 + (i * (wide - 8)) / Math.max(1, series.length - 1);
  const ends = r.ends.slice(-series.length);
  const chosen =
    picked !== undefined && series[picked] != null ? picked : undefined;
  const read = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const finger = ((e.clientX - box.left) / box.width) * W;
    let near: number | undefined;
    series.forEach((v, i) => {
      if (
        v !== null &&
        (near === undefined ||
          Math.abs(x(i) - finger) < Math.abs(x(near) - finger))
      )
        near = i;
    });
    if (near !== undefined && near !== picked) pick({ view, i: near });
  };
  const spots = heights.map((v, i) => (v === null ? null : { x: x(i), y: v }));
  const runs = bars ? [] : curve(spots);
  const mark = chosen ?? series.findLastIndex((v) => v !== null);
  const spot = spots[mark];
  const date = (i: number) =>
    shortDate(ends[i]).split(" ").slice(0, 2).join(" ");
  const shown = (v: number) =>
    k === "sleep"
      ? format(k, Math.round(v))
      : Number(v.toFixed(span < 8 ? 1 : 0));
  const every = Math.ceil(series.length / 4);
  return (
    <>
      <svg
        className={"pg-chart" + (bars ? " bars" : "")}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={label}
        onPointerDown={read}
        onPointerMove={read}
      >
        <defs>
          <linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity="0.42" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[min, min + span / 2, min + span].map((v) => (
          <g key={v} className="grid">
            <path d={`M${left} ${y(v)}H${W - right}`} />
            <text x={W - right + 8} y={y(v) + 4}>
              {shown(v)}
            </text>
          </g>
        ))}
        {target !== undefined && (
          <path className="aim" d={`M${left} ${y(target)}H${W - right}`} />
        )}
        {runs.map((run, i) => (
          <g key={i}>
            <path
              className="area"
              d={`${run.line}V${H - bottom}H${run.from.x}Z`}
              fill={`url(#${fill})`}
            />
            <path
              className="stroke"
              d={run.line + (run.single ? "h.01" : "")}
              pathLength="1"
            />
          </g>
        ))}
        {bars &&
          spots.map(
            (s, i) =>
              s && (
                <rect
                  key={i}
                  className="bar"
                  data-on={i === mark || undefined}
                  style={{ animationDelay: i * 28 + "ms" }}
                  x={s.x - Math.min(13, slot * 0.34)}
                  y={Math.min(s.y, H - bottom - 3)}
                  width={Math.min(26, slot * 0.68)}
                  height={Math.max(3, H - bottom - s.y)}
                  rx={Math.min(7, slot * 0.2)}
                />
              ),
          )}
        {spot && (
          <g className="mark" data-read={chosen !== undefined || undefined}>
            {chosen !== undefined && (
              <path d={`M${spot.x} ${top - 8}V${H - bottom}`} />
            )}
            {!bars && (
              <circle className="halo" cx={spot.x} cy={spot.y} r="11" />
            )}
            {!bars && <circle cx={spot.x} cy={spot.y} r="5" />}
          </g>
        )}
        {chosen !== undefined && (
          <text
            className="reading"
            y="16"
            x={Math.min(W - 74, Math.max(74, x(chosen)))}
            textAnchor="middle"
          >
            {format(k, series[chosen])} · {date(chosen)}
          </text>
        )}
        {series.map(
          (_, i) =>
            (series.length - 1 - i) % every === 0 && (
              <text
                key={i}
                className="when"
                x={x(i)}
                y={H - 6}
                textAnchor={
                  bars || (i && i < series.length - 1)
                    ? "middle"
                    : i
                      ? "end"
                      : "start"
                }
              >
                {date(i)}
              </text>
            ),
        )}
      </svg>
      {chosen !== undefined && slice[chosen][k].rows.length > 0 && (
        <div className="pg-point">
          <b>
            {shortDate(ends[chosen])} · {format(k, series[chosen])}
          </b>
          {slice[chosen][k].rows.slice(0, 4).map((row, i) => (
            <small key={i}>
              {shortDate(row.day)} · {row.text}
            </small>
          ))}
        </div>
      )}
    </>
  );
}
