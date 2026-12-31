import { sites, type ProgressBodies } from "../../../src/contracts/progress.ts";
import type { Item } from "../../../src/contracts/plan.ts";
import { shift } from "../../shared/dates.ts";
import { newId } from "../../shared/newId.ts";
export type Reading = ProgressBodies["checkin"];
export const fields = ["kg", ...sites] as const;
type Field = (typeof fields)[number];
// Keep the entered units on disk. Only comparisons and the diagram use cm.
export function reading(b: Reading | undefined, key: Field) {
  if (key === "kg") return b?.kg ?? null;
  const v = b?.tape?.[key];
  return v == null ? null : v * (b?.tape?.unit === "in" ? 2.54 : 1);
}
export function compareBody(
  a: Reading | undefined,
  b: Reading | undefined,
  key: Field,
) {
  const x = reading(a, key),
    y = reading(b, key);
  return x === null || y === null ? null : Number((y - x).toFixed(2));
}
export function weeklyBlocks(
  items: Item[],
  start: string,
  time: string,
  weeks: number,
): Item[] {
  const title = "Weekly check-in";
  return Array.from({ length: weeks }, (_, i) => shift(start, i * 7))
    .filter(
      (date) =>
        !items.some((i) => !i.removed && i.date === date && i.title === title),
    )
    .map((date) => ({
      id: newId("checkin"),
      date,
      title,
      time,
      area: "Planner",
      kind: "block",
      timing: { minutes: 10 },
      status: "Pending",
      note: "Open Progress → Body to record your measurements.",
    }));
}
