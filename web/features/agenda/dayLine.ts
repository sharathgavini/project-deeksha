import type { Item } from "../../../src/contracts/plan.ts";
import { minute } from "./nextUp.ts";

const dayEnd = 24 * 60;
export type Bar = {
  item: Item;
  // Percent of the line.
  left: number;
  width: number;
  // Entries at the same time stand in rows of their own.
  lane: number;
};

// Places the timed entries of a day on a line of whole hours. An entry without
// a length counts as half an hour. Nothing with a time gives no line.
export function dayLine(items: Item[], now?: string) {
  const timed = items
    .filter((i) => i.time)
    .map((item) => {
      const from = minute(item.time);
      const length = item.timing?.minutes || 30;
      return { item, from, to: Math.min(dayEnd, from + length) };
    })
    .sort((a, b) => a.from - b.from || b.to - a.to);
  if (!timed.length) return undefined;
  const start = Math.floor(Math.min(...timed.map((t) => t.from)) / 60);
  const end = Math.max(
    start + 1,
    Math.ceil(Math.max(...timed.map((t) => t.to)) / 60),
  );
  const at = (m: number) => ((m / 60 - start) / (end - start)) * 100;
  const free: number[] = [];
  const bars = timed.map(({ item, from, to }): Bar => {
    let lane = free.findIndex((until) => until <= from);
    if (lane < 0) lane = free.length;
    free[lane] = to;
    return { item, left: at(from), width: at(to) - at(from), lane };
  });
  const step = Math.max(1, Math.ceil((end - start) / 8));
  const hours = Array.from(
    { length: Math.floor((end - start) / step) + 1 },
    (_, i) => start + i * step,
  ).map((hour) => ({ hour, left: at(hour * 60) }));
  const here = now === undefined ? -1 : at(minute(now));
  return {
    bars,
    lanes: free.length,
    hours,
    now: here >= 0 && here <= 100 ? here : undefined,
  };
}
