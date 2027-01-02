import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { shift } from "../../shared/dates.ts";
import { newId } from "../../shared/newId.ts";
import { active, children } from "../../shared/records.ts";
import { weekdayOf } from "../../shared/repeats.ts";

export const frequencies = [
  "Once",
  "Every day",
  "Chosen days",
  "Weekly",
  "Monthly",
  "Yearly",
] as const;
export type Frequency = (typeof frequencies)[number];
// What one save takes, with the workout and topics of each.
export const most = 90;

// Always advance from the original date. A February clamp must not turn
// every later payment on the 31st into one on the 28th.
function occurrence(start: string, frequency: Frequency, offset: number) {
  if (frequency === "Weekly") return shift(start, 7 * offset);
  if (!["Monthly", "Yearly"].includes(frequency)) return shift(start, offset);
  const date = new Date(start);
  const anchor = date.getUTCDate();
  date.setUTCMonth(
    date.getUTCMonth() + offset * (frequency === "Yearly" ? 12 : 1) + 1,
    0,
  );
  date.setUTCDate(Math.min(date.getUTCDate(), anchor));
  return date.toISOString().slice(0, 10);
}

// The days from the first one on. Of chosen weekdays it can be a later one.
export function repeatDates(
  start: string,
  frequency: Frequency,
  days: number[],
  until = "9999-12-25",
) {
  if (frequency === "Once" || !start) return [start];
  const chosen = frequency === "Chosen days";
  const found: string[] = [];
  if (chosen && !days.length) return found;
  for (let offset = 0; found.length < most; offset++) {
    const date = occurrence(start, frequency, offset);
    if (date > until) break;
    if (!chosen || days.includes(weekdayOf(date))) found.push(date);
  }
  return found;
}
// Where a repeat ends unless another day is chosen.
export const usualEnd = (start: string, frequency: Frequency) =>
  occurrence(
    start,
    frequency,
    { Weekly: 11, Monthly: 11, Yearly: 4 }[frequency as string] ?? 27,
  );

const isSame = (a: Item, b: Item) =>
  !a.removed &&
  a.kind === b.kind &&
  a.time === b.time &&
  a.title.trim() === b.title.trim();
// Every one is an entry of its own. One that is already there is left alone.
export function copiesOf(entry: Item, dates: string[], items: Item[]): Item[] {
  return dates
    .filter(
      (date) =>
        date !== entry.date &&
        !items.some((i) => i.date === date && isSame(i, entry)),
    )
    .map((date) => {
      const copy: Item = {
        ...entry,
        id: newId("task"),
        status: "Pending",
        date,
      };
      if (entry.timing) {
        const { actual, focused, ...planned } = entry.timing;
        copy.timing = planned;
      }
      return copy;
    });
}
// The entry itself goes to the first day that is free when its own weekday is
// not among the chosen ones. What is done stays where it was done.
export function repeated(entry: Item, dates: string[], items: Item[]) {
  const free = dates.find(
    (date) =>
      !items.some(
        (i) => i.id !== entry.id && i.date === date && isSame(i, entry),
      ),
  );
  const first =
    dates.includes(entry.date) || entry.status !== "Pending" || !free
      ? entry
      : { ...entry, date: free };
  return { first, more: copiesOf(first, dates, items) };
}
// The ones after it that a repeat made, as far as nothing was done in them.
export const laterOf = (entry: Item, items: Item[]) =>
  entry.date && (!entry.kind || entry.kind === "block")
    ? items.filter(
        (i) =>
          i.date > entry.date && i.status === "Pending" && isSame(i, entry),
      )
    : [];

// What is in a block goes with each copy. Logs stay where they were made.
export function contentsOf(
  copies: Item[],
  entry: Item,
  changes: Rec[],
  records: Rec[],
): Rec[] {
  const now = [
    ...changes,
    ...records.filter(
      (r) => !changes.some((c) => c.kind === r.kind && c.id === r.id),
    ),
  ];
  const plans = children(now, "plan").filter(active);
  const targets = children(now, "rideTarget").filter(active);
  const links = children(now, "study").filter(active);
  return copies.flatMap(({ id, date }): Rec[] => [
    ...plans
      .filter((r) => r.body.entry === entry.id)
      .map((r) => ({
        ...r,
        id: newId("plan"),
        body: { ...r.body, entry: id, day: date },
      })),
    ...targets
      .filter((r) => r.body.entry === entry.id)
      .map((r) => ({
        ...r,
        id: newId("rideTarget"),
        body: { ...r.body, entry: id, day: date },
      })),
    ...links
      .filter((r) => r.body.entry === entry.id)
      .map((r) => ({ ...r, id: newId("study"), body: { entry: id } })),
  ]);
}
