// How often a meal comes back. The days are worked out where they are shown,
// so a repeat without an end is one row.
import { day, oneOf, orBlank, whole, type Check } from "./checks.ts";

// Some of the weekdays. Monday is 0.
export const weekdays: Check = (v) =>
  Array.isArray(v) &&
  v.every((d) => whole(0, 6)(d)) &&
  new Set(v).size === v.length;
export type Repeating = {
  from: string;
  every: "day" | "week" | "month";
  // Every so many days or weeks.
  n: number;
  // Only for weeks. Monday is 0.
  days: number[];
  // The last day, or blank while it goes on.
  until: string;
  // Days that are planned by themselves instead.
  skip: string[];
};
export const repeating: { [K in keyof Repeating]: Check } = {
  from: day,
  every: oneOf(["day", "week", "month"]),
  n: whole(1, 365),
  days: weekdays,
  until: orBlank(day),
  skip: (v) => Array.isArray(v) && v.length <= 400 && v.every(day),
};
export const validRepeating = (r: Repeating) =>
  (r.every !== "week" || r.days.length > 0) && (!r.until || r.until >= r.from);
// One day of it has the ID of the repeat and the day. The ID leaves room for
// that, and for the log of that day.
export const repeatId: Check = (v) =>
  typeof v === "string" && /^[A-Za-z0-9-]{1,36}$/.test(v);
export const occurrenceId = (repeat: string, date: string) =>
  repeat + "-" + date;
