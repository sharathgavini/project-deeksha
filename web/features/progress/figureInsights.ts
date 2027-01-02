// What the figures of a measure say, in plain sentences. Each is counted from
// the person's own records, and there is none where too little is known.
import { measures, type Measure } from "../../../src/contracts/progress.ts";
import { daysBetween, shift, shortDate } from "../../shared/dates.ts";
import { format, incomplete, metrics, type Report } from "./progressMetrics.ts";
import type { ProgressGoal } from "./weekProgress.ts";

export type Insight = {
  kind: "best" | "run" | "pace" | "usual" | "kept";
  text: string;
};

const round = (v: number) => Math.round(v * 10) / 10;
const few = ["", "", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];

export function insights(
  r: Report,
  k: Measure,
  goal?: ProgressGoal["body"],
): Insight[] {
  const unit = r.monthly ? "month" : "week";
  const all = r.weeks.map((w, i) => ({
    value: incomplete(k, w[k]) ? null : w[k].value,
    end: r.ends[i],
  }));
  const last = all[all.length - 1];
  // A running week is not yet compared with whole ones.
  const whole = r.monthly
    ? shift(r.end, 1).slice(8) === "01"
    : daysBetween(r.start, r.end) === 6;
  const past = whole ? all : all.slice(0, -1);
  const known = past.filter(
    (w): w is { value: number; end: string } => w.value !== null,
  );
  if (known.length < 3) return [];
  const out: Insight[] = [];
  // Weight has no best of its own, only a goal.
  if (k !== "weight") {
    const top = Math.max(...known.map((w) => w.value));
    const low = Math.min(...known.map((w) => w.value));
    const now = last.value;
    if (now !== null && now > top && !whole)
      out.push({
        kind: "best",
        text: `Already the best ${unit} of the last ${all.length}, with ${format(k, now)}.`,
      });
    else if (top > low) {
      const best = known.findLast((w) => w.value === top)!;
      out.push({
        kind: "best",
        text:
          best.end === last.end
            ? `The best ${unit} of the last ${all.length}, with ${format(k, top)}.`
            : `Best ${unit}: ${format(k, top)}, up to ${shortDate(best.end)}.`,
      });
    }
  }
  // Whole weeks in a row that went the same way, without a gap.
  let run = 0,
    way = 0;
  for (let i = past.length - 1; i > 0; i--) {
    const a = past[i - 1].value,
      b = past[i].value;
    if (a === null || b === null || a === b) break;
    if (way && Math.sign(b - a) !== way) break;
    way = Math.sign(b - a);
    run++;
  }
  if (run >= 2)
    out.push({
      kind: "run",
      text: `${few[run] ?? run} ${unit}s in a row ${way > 0 ? "up" : "down"}, from ${format(k, past[past.length - 1 - run].value)} to ${format(k, past[past.length - 1].value)}.`,
    });
  // Where the last four whole weeks lead, when that is toward the goal.
  const recent = past.slice(-4);
  const at = recent[recent.length - 1].value;
  const before = recent[0].value;
  if (
    goal &&
    !r.monthly &&
    recent.length === 4 &&
    at !== null &&
    before !== null
  ) {
    const step = (at - before) / 3;
    const left = goal.target - at;
    if (left * (goal.target - goal.start) <= 0)
      out.push({ kind: "pace", text: "The goal is reached." });
    else if (step * left > 0 && left / step <= 104) {
      const day = shift(recent[3].end, Math.ceil((7 * left) / step));
      // The last whole week can be days ago, and a day that is over says nothing.
      if (day > r.end)
        out.push({
          kind: "pace",
          text: `At the pace of the last four weeks, ${format(k, goal.target)} comes around ${shortDate(day)}, ${day <= goal.due ? "in time for" : "after"} ${shortDate(goal.due)}.`,
        });
    }
  }
  if (out.length < 3) {
    const sum = known.reduce((t, w) => t + w.value, 0) / known.length;
    const usual =
      metrics[k].unit === "%" || k === "sleep" ? Math.round(sum) : round(sum);
    out.push({
      kind: "usual",
      text: `A usual ${unit} is ${format(k, usual)}.`,
    });
  }
  const blank = past.length - known.length;
  if (out.length < 3 && blank > 0)
    out.push({
      kind: "kept",
      text: `Logged in ${known.length} of the last ${past.length} ${unit}s.`,
    });
  return out.slice(0, 3);
}

// What is worth seeing first, at most one for each measure.
export function standouts(
  r: Report,
  goalFor: (m: Measure) => ProgressGoal | undefined,
  most = 3,
) {
  const order = ["pace", "run", "best"];
  return measures
    .flatMap((m) => {
      const found = insights(r, m, goalFor(m)?.body)
        .filter((i) => order.includes(i.kind))
        .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))[0];
      return found ? [{ measure: m, ...found }] : [];
    })
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
    .slice(0, most);
}
