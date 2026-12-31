// The meals of a day as this household named and ordered them, and the times
// that this person set for them.
import type { Home } from "../../src/contracts/household.ts";
import {
  firstMeals,
  mealOf,
  type MealType,
  type Placed,
} from "../../src/contracts/meals.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { clockNow } from "./clock.ts";
import { children } from "./records.ts";

// Every one, hidden ones included, in the order of the day.
export function mealTypes(home: Home | null): MealType[] {
  const all = new Map<string, MealType>(
    firstMeals.map(({ id, name, order, hidden }) => [
      id,
      { id, name, order, hidden },
    ]),
  );
  for (const s of home?.shared ?? [])
    if (s.kind === "slot") all.set(s.id, { id: s.id, ...s.body });
  return [...all.values()].sort(
    (a, b) => a.order - b.order || a.id.localeCompare(b.id),
  );
}
// The ones to choose from. The one that a record has stays, though hidden.
export const offeredMeals = (home: Home | null, now?: string) =>
  withUnknown(mealTypes(home), now ? [now] : []).filter(
    (m) => !m.hidden || m.id === now,
  );
// The ones that these records need, so that none of them ever goes missing.
export function mealsUsed(home: Home | null, bodies: Placed[]) {
  const used = new Set(bodies.map(mealOf));
  return withUnknown(mealTypes(home), used).filter((m) => used.has(m.id));
}
// A meal of a household that this person has left has no name here any more.
const withUnknown = (types: MealType[], used: Iterable<string>) => [
  ...types,
  ...[...used]
    .filter((id) => !types.some((t) => t.id === id))
    .map((id) => ({ id, name: "Other meal", order: 1e6, hidden: true })),
];
export const mealName = (home: Home | null, body: Placed) =>
  mealsUsed(home, [body])[0].name;
export const mealOrder = (home: Home | null) => {
  const places = new Map(mealTypes(home).map((m, i) => [m.id, i]));
  return (body: Placed) => places.get(mealOf(body)) ?? places.size;
};

// The first one after `from` that is not taken yet, or else any other.
export function mealAfter(home: Home | null, from: string, taken: string[]) {
  const all = offeredMeals(home);
  const at = all.findIndex((m) => m.id === from);
  return [...all.slice(at + 1), ...all].find((m) => !taken.includes(m.id))?.id;
}

export const mealTimesId = "meal-times";
// By meal ID. One without a time is never suggested by itself.
export const mealTimes = (records: Rec[]): Record<string, string> => ({
  ...Object.fromEntries(firstMeals.map((m) => [m.id, m.time])),
  ...children(records, "mealTimes").find((r) => r.id === mealTimesId)?.body
    .times,
});
const minutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
// The meal whose time is nearest, also over midnight.
export function suggestedMeal(
  home: Home | null,
  records: Rec[],
  now = clockNow(),
) {
  const times = mealTimes(records);
  const away = (id: string) => {
    if (!times[id]) return 1e6;
    const by = Math.abs(minutes(times[id]) - minutes(now));
    return Math.min(by, 1440 - by);
  };
  const [first, ...rest] = offeredMeals(home);
  return (
    rest.reduce((a, b) => (away(b.id) < away(a.id) ? b : a), first)?.id ??
    "dinner"
  );
}
