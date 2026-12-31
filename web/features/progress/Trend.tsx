import { useState } from "react";
import type { Measure } from "../../../src/contracts/progress.ts";
import { shortDate } from "../../shared/dates.ts";
import { format, metrics, type Report } from "./progressMetrics.ts";
import { title } from "./progressText.ts";

// A gap in the line is a week without a value. Clicking any point reveals its details.
export function Trend({
  r,
  k,
  range = r.weeks.length,
  small = false,
  onSelect,
}: {
  r: Report;
  k: Measure;
  range?: number;
  small?: boolean;
  onSelect?: (index: number) => void;
}) {
  const [selected, setSelected] = useState<number>();
  const slice = r.weeks.slice(-range);
  const series = slice.map((w) => w[k].value);
  const values = series.filter((v) => v !== null);
  if (!values.length)
    return small ? <span /> : <p className="pg-empty">{metrics[k].hint}</p>;
  const lo = Math.min(...values),
    hi = Math.max(...values);
  const step = Math.max(metrics[k].minimumSpan, hi - lo) / 4;
  const min = Math.max(0, lo - (step * 4 - hi + lo) / 2);
  const denom = Math.max(1, series.length - 1);
  const x = (i: number) =>
    small ? 4 + (i * 119) / denom : 9 + (i * 391) / denom;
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
  const activeIdx =
    selected !== undefined &&
    selected < series.length &&
    series[selected] !== null
      ? selected
      : undefined;
  const activeBucket = activeIdx !== undefined ? slice[activeIdx] : undefined;
  const activeDate =
    activeIdx !== undefined
      ? r.ends[r.ends.length - series.length + activeIdx]
      : undefined;
  return (
    <>
      <svg
        className={small ? "pg-spark" : "pg-chart"}
        viewBox={small ? "0 0 128 33" : "0 0 480 194"}
        role="img"
        aria-label={
          title(k) +
          (r.monthly ? " monthly trend, " : " weekly trend, ") +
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
          const date = r.ends[r.ends.length - series.length + i];
          const isPicked = activeIdx === i;
          return (
            <g key={i}>
              {v !== null && (
                <circle
                  cx={x(i)}
                  cy={y(v)}
                  r={
                    small
                      ? i === series.length - 1
                        ? 3
                        : 1.3
                      : isPicked
                        ? 7
                        : i === series.length - 1
                          ? 5
                          : 3.5
                  }
                  stroke="currentColor"
                  strokeWidth={small ? 0 : 2}
                  fill={
                    small || isPicked || i === series.length - 1
                      ? "currentColor"
                      : "var(--paper)"
                  }
                  style={small ? undefined : { cursor: "pointer" }}
                  onClick={
                    small
                      ? undefined
                      : () => {
                          setSelected(i);
                          onSelect?.(i);
                        }
                  }
                >
                  <title>
                    {shortDate(date)} · {format(k, v)}
                  </title>
                </circle>
              )}
              {!small && v !== null && (
                <circle
                  cx={x(i)}
                  cy={y(v)}
                  r={14}
                  fill="transparent"
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    setSelected(i);
                    onSelect?.(i);
                  }}
                />
              )}
              {!small &&
                (series.length <= 4 ||
                  [
                    0,
                    Math.floor(series.length / 3),
                    Math.floor((series.length * 2) / 3),
                    series.length - 1,
                  ].includes(i)) && (
                  <text
                    x={x(i)}
                    y="182"
                    textAnchor={
                      i === 0
                        ? "start"
                        : i === series.length - 1
                          ? "end"
                          : "middle"
                    }
                  >
                    {shortDate(date).split(" ").slice(0, 2).join(" ")}
                  </text>
                )}
            </g>
          );
        })}
      </svg>
      {!small && activeBucket && activeDate && (
        <div className="pg-point">
          <b>
            {shortDate(activeDate)} · {format(k, activeBucket[k].value)}
          </b>
          {activeBucket[k].rows.slice(0, 4).map((row, idx) => (
            <small key={idx}>
              {shortDate(row.day)} · {row.text}
            </small>
          ))}
        </div>
      )}
    </>
  );
}
