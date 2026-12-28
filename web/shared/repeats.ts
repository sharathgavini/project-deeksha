// The days of a repeat, and how to say it.
import { occurrenceId, type Repeating } from "../../src/contracts/repeats.ts";
import { daysBetween, monday, shift, shortDate } from "./dates.ts";

type Rule = Pick<Repeating, "from" | "every" | "n" | "days">;
const lastDayOf = (month: string) => {
  const next = new Date(month + "-01");
  next.setUTCMonth(next.getUTCMonth() + 1);
  return shift(next.toISOString().slice(0, 10), -1);
};
const weekdayOf = (date: string) => daysBetween(monday(date), date);
export function fallsOn({ from, every, n, days }: Rule, date: string) {
  if (date < from) return false;
  if (every === "day") return daysBetween(from, date) % n === 0;
  if (every === "week")
    return (
      days.includes(weekdayOf(date)) &&
      (daysBetween(monday(from), monday(date)) / 7) % n === 0
    );
  // The 29th to the 31st come on the last day of a month that is shorter.
  const last = lastDayOf(date.slice(0, 7));
  const wanted = date.slice(0, 8) + from.slice(8);
  return date === (wanted > last ? last : wanted);
}
export function datesOf(repeat: Repeating, from: string, to: string) {
  const { until, skip } = repeat;
  const end = until && until < to ? until : to;
  const found: string[] = [];
  for (
    let date = from > repeat.from ? from : repeat.from;
    date <= end;
    date = shift(date, 1)
  )
    if (fallsOn(repeat, date) && !skip.includes(date)) found.push(date);
  return found;
}
// The day of the last of so many times.
export function lastOf(rule: Rule, count: number) {
  let date = rule.from;
  for (let left = count; ; date = shift(date, 1))
    if (fallsOn(rule, date) && --left < 1) return date;
}

type Row = { id: string; archived: boolean };
// The days of these repeats, except for the ones that have a row of their own:
// a day that was changed, or one that was taken out.
export function occurrences<R extends Row & { body: Repeating }>(
  repeats: R[],
  singles: Row[],
  from: string,
  to: string,
) {
  const own = new Set(singles.map((s) => s.id));
  return repeats
    .filter((r) => !r.archived)
    .flatMap((repeat) =>
      datesOf(repeat.body, from, to)
        .map((date) => ({ repeat, date, id: occurrenceId(repeat.id, date) }))
        .filter(({ id }) => !own.has(id)),
    );
}
// The repeat and the day that such an ID tells.
export const partsOf = (id: string) =>
  /^(.+)-(\d{4}-\d\d-\d\d)$/.exec(id)?.slice(1) as
    [repeat: string, date: string] | undefined;

const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const nth = (n: number) =>
  n +
  (n % 100 > 10 && n % 100 < 14
    ? "th"
    : (["th", "st", "nd", "rd"][n % 10] ?? "th"));
export function repeatText(repeat: Rule & { until: string }) {
  const { from, every, n, until } = repeat;
  const days = [...repeat.days].sort().map((d) => names[d]);
  const often =
    every === "day"
      ? n === 1
        ? "every day"
        : n === 2
          ? "every other day"
          : `every ${n} days`
      : every === "week"
        ? (n === 1 ? "every " : `every ${n} weeks on `) + days.join(", ")
        : "every month on the " + nth(Number(from.slice(8)));
  return "Repeats " + often + (until && " until " + shortDate(until));
}
export { weekdayOf };
