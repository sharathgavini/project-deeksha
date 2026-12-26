import type { Bodies, Rec } from "../../../src/contracts/records.ts";
import { shift } from "../../shared/dates.ts";
import { active, children } from "../../shared/records.ts";
import { tidy } from "./rideFigures.ts";

export const total = (values: (number | null)[]) => {
  const known = values.filter((v) => v !== null);
  return known.length ? tidy(known.reduce((sum, v) => sum + v, 0)) : null;
};
export const between = <K extends "ride" | "sleep">(
  records: Rec[],
  kind: K,
  from: string,
  to: string,
) =>
  (children(records, kind) as Rec<"ride" | "sleep">[])
    .filter((r) => active(r) && r.body.day >= from && r.body.day <= to)
    .map((r) => r.body) as Bodies[K][];
// Seven days up to and including this one.
export const trend = (records: Rec[], end: string) =>
  Array.from({ length: 7 }, (_, i) => {
    const day = shift(end, i - 6);
    const rides = between(records, "ride", day, day);
    return { day, km: total(rides.map((r) => r.km)), rides: rides.length };
  });
export function sleepAverage(records: Rec[], end: string, from?: string) {
  const nights = between(records, "sleep", from ?? shift(end, -6), end);
  const sum = total(nights.map((n) => n.minutes));
  return {
    minutes: sum === null ? null : Math.round(sum / nights.length),
    nights: nights.length,
  };
}
