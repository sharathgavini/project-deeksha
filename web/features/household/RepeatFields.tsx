import type { Repeating } from "../../../src/contracts/repeats.ts";
import { daysBetween, shift, weekday } from "../../shared/dates.ts";
import { lastOf, weekdayOf } from "../../shared/repeats.ts";
import { Field } from "../../ui/Controls.tsx";

const choices = [
  ["", "Does not repeat"],
  ["1", "Every day"],
  ["2", "Every other day"],
  ["n", "Every few days"],
  ["days", "On chosen weekdays"],
  ["week", "Every week"],
  ["weeks", "Every few weeks"],
  ["month", "Every month"],
] as const;
// As it is chosen in a form. Blank does not repeat.
export type Rule = {
  often: (typeof choices)[number][0];
  n: string;
  days: number[];
  ends: "never" | "on" | "after";
  until: string;
  count: string;
};
const oftenOf = ({ every, n, days, from }: Repeating): Rule["often"] =>
  every === "month"
    ? "month"
    : every === "day"
      ? n < 3
        ? (String(n) as "1" | "2")
        : "n"
      : n > 1
        ? "weeks"
        : days.length === 1 && days[0] === weekdayOf(from)
          ? "week"
          : "days";
export const ruleOf = (r?: Repeating): Rule => ({
  often: r ? oftenOf(r) : "",
  n: String(r && r.n > 1 ? r.n : 3),
  days: r?.days ?? [],
  ends: r?.until ? "on" : "never",
  until: r?.until ?? "",
  count: "10",
});
// What is saved. A number of times becomes the day of the last one.
export function repeatingOf(
  rule: Rule,
  from: string,
  skip: string[],
): Repeating | undefined {
  const { often, ends } = rule;
  if (!often) return;
  const picked = often === "days" || (often === "weeks" && rule.days.length);
  const weekly = picked || often === "week" || often === "weeks";
  const days = !weekly ? [] : picked ? rule.days : [weekdayOf(from)];
  if (weekly && !days.length) throw Error("Choose at least one weekday.");
  const part = {
    from,
    every: weekly ? "week" : often === "month" ? "month" : "day",
    n:
      often === "2"
        ? 2
        : often === "n" || often === "weeks"
          ? Number(rule.n)
          : 1,
    days: days.toSorted(),
  } as const;
  const until =
    ends === "on"
      ? rule.until
      : ends === "after"
        ? lastOf(part, Number(rule.count))
        : "";
  if (until && until < from) throw Error("Let it end after it starts.");
  return { ...part, until, skip };
}

// How often a meal comes back, and for how long.
export function RepeatFields({
  rule,
  change,
}: {
  rule: Rule;
  change: (next: Rule) => void;
}) {
  const put = (part: Partial<Rule>) => change({ ...rule, ...part });
  const { often, ends } = rule;
  const few = often === "n" || often === "weeks";
  return (
    <>
      <Field label="Repeat">
        <select
          value={often}
          onChange={(e) =>
            put({ often: choices[e.target.selectedIndex][0], days: [] })
          }
        >
          {choices.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </Field>
      {few && (
        <Field
          label={
            often === "n"
              ? "Days from one to the next"
              : "Weeks from one to the next"
          }
        >
          <input
            type="number"
            inputMode="numeric"
            min="2"
            max={often === "n" ? 365 : 52}
            required
            value={rule.n}
            onChange={(e) => put({ n: e.target.value })}
          />
        </Field>
      )}
      {(often === "days" || often === "weeks") && (
        <div className="weekdays" role="group" aria-label="Weekdays">
          {Array.from({ length: 7 }, (_, d) => {
            const name = weekday(shift("2026-01-05", d));
            const on = rule.days.includes(d);
            return (
              <button
                type="button"
                key={d}
                aria-pressed={on}
                aria-label={name}
                onClick={() =>
                  put({
                    days: on
                      ? rule.days.filter((x) => x !== d)
                      : [...rule.days, d],
                  })
                }
              >
                {name.slice(0, 2)}
              </button>
            );
          })}
        </div>
      )}
      {often && (
        <Field label="Ends">
          <select
            value={ends}
            onChange={(e) => put({ ends: e.target.value as Rule["ends"] })}
          >
            <option value="never">When stopped</option>
            <option value="on">On a date</option>
            <option value="after">After a number of times</option>
          </select>
        </Field>
      )}
      {often && ends === "on" && (
        <Field label="Last day">
          <input
            type="date"
            required
            max="9999-12-25"
            value={rule.until}
            onChange={(e) => put({ until: e.target.value })}
          />
        </Field>
      )}
      {often && ends === "after" && (
        <Field label="Times">
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max="365"
            required
            value={rule.count}
            onChange={(e) => put({ count: e.target.value })}
          />
        </Field>
      )}
    </>
  );
}

type Row = { id: string; archived: boolean; body: Repeating };
// A repeat that ends before this day. It goes when no day of it is left.
export const endedBefore = <R extends Row>(repeat: R, day: string): R =>
  daysBetween(repeat.body.from, day) < 1
    ? { ...repeat, archived: true }
    : { ...repeat, body: { ...repeat.body, until: shift(day, -1) } };
