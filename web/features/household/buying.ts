// What to buy on a day. It is worked out from the plan each time, so a changed or
// removed meal never leaves a reminder behind. What is bought is the tick of the
// grocery line, up to and with that day, so both lists always agree.
import {
  buyingId,
  type Got,
  type When,
} from "../../../src/contracts/buying.ts";
import type { Home, SharedBodies } from "../../../src/contracts/household.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { monday, shift } from "../../shared/dates.ts";
import { nameKey, usualWhen } from "../../shared/ingredients.ts";
import { children } from "../../shared/records.ts";
import {
  cooking,
  covered,
  linesOf,
  tickId,
  type Cooking,
  type Line,
} from "./groceryLines.ts";
import { sharedOf } from "./meals.ts";
import { ownMeals } from "./ownMeals.ts";

export const ownBuying = (records: Rec[]) =>
  children(records, "buying").find((r) => r.id === buyingId)?.body;
export const sharedWhen = (home: Home | null) =>
  home ? (sharedOf(home, "buy")[0]?.body.when ?? {}) : {};
const told = (when: Record<string, When>, name: string) =>
  Object.hasOwn(when, nameKey(name)) ? when[nameKey(name)] : undefined;
// What was chosen for only one person's meals counts first there, and is never
// used for shared ones.
export const whenOf = (
  name: string,
  home: Home | null,
  records: Rec[],
  own: boolean,
): When =>
  (own ? told(ownBuying(records)?.when ?? {}, name) : undefined) ??
  told(sharedWhen(home), name) ??
  usualWhen(name);

type Amount = Got[string];
export type Need = Amount & {
  // The grocery line, or the same for the meals of only this person.
  id: string;
  own: boolean;
  week: string;
  // Whether it is for the week that starts tomorrow.
  ahead: boolean;
  line: Line;
  done: boolean;
  // What the line holds once this is bought, and when that is taken back.
  bought: Amount;
  before?: Amount;
};
const none: Amount = { quantity: null, unknown: 0 };
const less = (a: Amount, b: Amount): Amount => ({
  quantity:
    a.quantity === null
      ? null
      : Number(Math.max(0, a.quantity - (b.quantity ?? 0)).toPrecision(10)),
  unknown: Math.max(0, a.unknown - b.unknown),
});
const smaller = (a: Amount, b: Amount): Amount => ({
  quantity:
    a.quantity === null || b.quantity === null
      ? null
      : Math.min(a.quantity, b.quantity),
  unknown: Math.min(a.unknown, b.unknown),
});
const amountOf = ({ quantity, unknown }: Amount): Amount => ({
  quantity,
  unknown,
});

export function toBuy(
  home: Home | null,
  records: Rec[],
  date: string,
  today: string,
): Need[] {
  if (date < today) return [];
  const got = ownBuying(records)?.got ?? {};
  const ticks = new Map<string, SharedBodies["tick"]>(
    home ? sharedOf(home, "tick").map((t) => [t.id, t.body]) : [],
  );
  const needs = (
    own: boolean,
    when: When,
    // The days that this reminder is for.
    [from, to]: [string, string],
  ): Need[] => {
    const plan = (a: string, b: string): Cooking[] =>
      a > b
        ? []
        : own
          ? ownMeals(home, records, a, b).map((m) => m.body)
          : home
            ? cooking(home, a, b)
            : [];
    const week = monday(from);
    const all = linesOf(plan(week, to));
    const past = linesOf(plan(week, shift(from, -1)));
    return linesOf(plan(from, to))
      .filter((l) => whenOf(l.name, home, records, own) === when)
      .map((line) => {
        const id = tickId(week, line);
        const upTo = all.find((l) => l.key === line.key)!;
        const earlier = past.find((l) => l.key === line.key);
        const have = own
          ? Object.hasOwn(got, id)
            ? { ...got[id], done: true }
            : undefined
          : ticks.get(id);
        return {
          ...smaller(line, less(upTo, have?.done ? have : none)),
          ...{ id, own, week, line, ahead: week > date },
          done: covered(upTo, have),
          bought: amountOf(upTo),
          before: earlier && amountOf(earlier),
        };
      });
  };
  const next = shift(date, 1);
  const spans: [When, [string, string]][] = [
    ["day", [date, date]],
    // Planned too late for the Sunday before, or forgotten then.
    ...(date === today
      ? [["sunday", [date, shift(monday(date), 6)]] as [When, [string, string]]]
      : []),
    ...(monday(next) === next
      ? [["sunday", [next, shift(next, 6)]] as [When, [string, string]]]
      : []),
  ];
  return [false, true].flatMap((own) =>
    spans.flatMap(([when, days]) => needs(own, when, days)),
  );
}
