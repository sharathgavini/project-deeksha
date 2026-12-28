// Which days are vegetarian, by the weekdays that each person chose. No eggs,
// meat or fish. A day that is over keeps the choice it had.
import type {
  Home,
  Shared,
  SharedBodies,
} from "../../src/contracts/household.ts";
import { shift, weekday } from "./dates.ts";
import { weekdayOf } from "./repeats.ts";

type Sets = SharedBodies["vegDays"]["sets"];
export const vegDaysOf = (home: Home | null, member: number) =>
  home?.shared.find(
    (s): s is Shared<"vegDays"> =>
      s.kind === "vegDays" && s.id === String(member),
  );
const chosenOn = (sets: Sets, date: string) =>
  sets.findLast((s) => s.from <= date)?.days ?? [];
export const vegWeekdays = (home: Home, member: number, date: string) =>
  chosenOn(vegDaysOf(home, member)?.body.sets ?? [], date);
// The people for whom this day is vegetarian. A meal for only one person asks
// for that person alone.
export const vegFor = (home: Home | null, date: string, only?: number) =>
  (home?.members ?? []).filter(
    (m) =>
      (only === undefined || m.id === only) &&
      vegWeekdays(home!, m.id, date).includes(weekdayOf(date)),
  );
export const isVegDay = (home: Home | null, date: string, only?: number) =>
  vegFor(home, date, only).length > 0;
// One without a marker is unknown, which does not count as vegetarian.
export const fitsDay = (
  home: Home | null,
  body: { veg?: boolean },
  date: string,
  only?: number,
) => body.veg === true || !isVegDay(home, date, only);
// These weekdays from today on. What was chosen for the days before stays.
export function chosenFrom(sets: Sets, days: number[], today: string): Sets {
  const past = sets.filter((s) => s.from < today);
  const next = days.toSorted();
  return String(past.at(-1)?.days ?? []) === String(next)
    ? past
    : [...past, { from: today, days: next }];
}
// Monday is 0. The fifth of January 2026 was one.
export const weekdayName = (d: number) => weekday(shift("2026-01-05", d));
