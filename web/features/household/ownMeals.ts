// What this person planned for themselves, with each day of their repeats.
import type { Rec } from "../../../src/contracts/records.ts";
import { occurrences, partsOf } from "../../shared/repeats.ts";
import { active, children } from "../../shared/records.ts";

// The days of repeats only. The meals themselves are records already.
export const ownRepeated = (records: Rec[], from: string, to = from) =>
  occurrences(
    children(records, "mealRepeat"),
    children(records, "meal"),
    from,
    to,
  ).map(({ repeat, id, date: day }): Rec<"meal"> => {
    const { from, every, n, days, until, skip, ...meal } = repeat.body;
    return {
      ...{ kind: "meal", id, parent: null, archived: false },
      body: { ...meal, day },
    };
  });
export const ownMeals = (records: Rec[], from: string, to = from) => [
  ...children(records, "meal").filter(
    (m) => active(m) && m.body.day >= from && m.body.day <= to,
  ),
  ...ownRepeated(records, from, to),
];
export function ownMeal(records: Rec[], id: string) {
  const saved = children(records, "meal").find((m) => m.id === id);
  if (saved) return active(saved) ? saved : undefined;
  const date = partsOf(id)?.[1];
  return date ? ownRepeated(records, date).find((m) => m.id === id) : undefined;
}
export const ownRepeatOf = (records: Rec[], id: string) =>
  children(records, "mealRepeat").find((r) => r.id === partsOf(id)?.[0]);
