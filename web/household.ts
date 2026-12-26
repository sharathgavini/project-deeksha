// The shared week worked out from what two people planned. Nothing here reads a
// private record, so the list and the plan are the same for both.
import type {
  Dish,
  Home,
  Shared,
  SharedBodies,
  SharedKind,
} from "../src/homeTypes.ts";
import type { FoodItem, Rec } from "../src/trackTypes.ts";
import { amountText, scale } from "./nutrition.ts";
import { shift } from "./week.ts";
export type { Dish, Home, Shared } from "../src/homeTypes.ts";

export const sharedOf = <K extends SharedKind>(home: Home, kind: K) =>
  home.shared.filter((s) => s.kind === kind) as Shared<K>[];
// The household with these in place of what they had before.
export function withShared(home: Home, changes: Shared[]): Home {
  const key = (s: Shared) => s.kind + "/" + s.id;
  const next = new Map(
    changes.map((c) => [key(c), { ...c, author: home.me } as Shared]),
  );
  const kept = home.shared.map((old) => {
    const changed = next.get(key(old));
    next.delete(key(old));
    return changed ?? old;
  });
  return { ...home, shared: [...kept, ...next.values()] };
}
// Grocery ticks show at once, before the server has them. To keep both people's
// lists the same, the last state from the server and this page's own taps stay
// apart, and the list on screen is the two put together:
// 1. A tap waiting for its answer covers the server's state for that line.
// 2. The answer gives the tick count the household reached with that tap.
// 3. A server state with that count already includes the tap, and perhaps a
//    newer one by the other person, so from then on the server's state shows.
// A later tap on a line replaces the earlier one here. The server skips an
// earlier tap that arrives after it.
export type PendingTick = {
  household: number;
  tapNumber: number;
  mark: Shared<"tick">;
  // The household's tick count with this tap in it, once the server answered.
  savedAtCount?: number;
};
// By line, the latest tap on each.
export type PendingTicks = Record<string, PendingTick>;
export const withPendingTicks = (home: Home, pending: PendingTicks): Home =>
  withShared(
    home,
    Object.values(pending)
      .filter(
        (p) =>
          p.household === home.id &&
          (p.savedAtCount === undefined || p.savedAtCount > home.ticks),
      )
      .map((p) => p.mark),
  );
// Marks a tap as saved, unless a later one has replaced it.
export const confirmTick = (
  pending: PendingTicks,
  line: string,
  tapNumber: number,
  savedAtCount: number,
): PendingTicks =>
  pending[line]?.tapNumber === tapNumber
    ? { ...pending, [line]: { ...pending[line], savedAtCount } }
    : pending;
export const dropTick = (
  pending: PendingTicks,
  line: string,
  tapNumber: number,
): PendingTicks => {
  if (pending[line]?.tapNumber !== tapNumber) return pending;
  const { [line]: failed, ...rest } = pending;
  return rest;
};

export const savedOf = (home: Home | null, { kind, id }: Shared) =>
  home?.shared.find((s) => s.kind === kind && s.id === id);
const planned = (home: Home) =>
  sharedOf(home, "dish").filter((d) => !d.archived);
export const inWeek = (home: Home, week: string) =>
  planned(home).filter(
    (d) => d.body.day >= week && d.body.day < shift(week, 7),
  );

export const portionOf = (dish: Pick<Dish, "portions">, member: number) =>
  dish.portions[member] ?? 0;
// Only people who are still in the household.
export const portionsFor = (dish: Pick<Dish, "portions">, home: Home) =>
  home.members.reduce((sum, m) => sum + portionOf(dish, m.id), 0);
// What goes in the pot for everyone together.
export const cooked = (dish: Omit<Dish, "day">, home: Home): FoodItem[] =>
  scale(dish.items, portionsFor(dish, home) / dish.servings);

// The owner's portion of each shared meal, in the form their own plan has.
export const mealsFor = (home: Home | null): Rec<"meal">[] =>
  home
    ? planned(home)
        .filter((d) => portionOf(d.body, home.me) > 0)
        .map(({ id, body: b }) => {
          const portions = portionOf(b, home.me);
          return {
            kind: "meal",
            id,
            parent: null,
            archived: false,
            body: {
              day: b.day,
              time: b.time,
              slot: b.slot,
              title: b.title,
              portions,
              items: scale(b.items, portions / b.servings).map((i) => ({
                ...i,
                portioned: true as const,
              })),
              steps: b.steps,
              note: b.note,
              origin: "recipe",
            },
          };
        })
    : [];

// Units that convert exactly. A cup or a piece differs by food and by kitchen,
// so those only add up with themselves.
const sizes: Partial<Record<FoodItem["unit"], [FoodItem["unit"], number]>> = {
  kg: ["g", 1000],
  L: ["ml", 1000],
  tbsp: ["tsp", 3],
};
export type Line = {
  key: string;
  name: string;
  // The base unit the quantity is in.
  unit: FoodItem["unit"];
  quantity: number | null;
  // How many entries gave no quantity.
  unknown: number;
  dishes: string[];
};
export function groceries(home: Home, week: string): Line[] {
  const lines = new Map<string, Line>();
  for (const { body } of inWeek(home, week)) {
    if (!portionsFor(body, home)) continue;
    for (const item of cooked(body, home)) {
      const [unit, size] = sizes[item.unit] ?? [item.unit, 1];
      const name = item.name.trim().replace(/\s+/g, " ");
      const key = unit + "|" + name.toLowerCase();
      const line = lines.get(key) ?? {
        key,
        name,
        unit,
        quantity: null,
        unknown: 0,
        dishes: [],
      };
      if (item.quantity === null) line.unknown++;
      else
        line.quantity = Number(
          ((line.quantity ?? 0) + item.quantity * size).toPrecision(10),
        );
      if (!line.dishes.includes(body.title)) line.dishes.push(body.title);
      lines.set(key, line);
    }
  }
  return [...lines.values()].sort((a, b) =>
    a.name.toLowerCase().localeCompare(b.name.toLowerCase()),
  );
}
const inUnits = (quantity: number, base: FoodItem["unit"]) => {
  const [unit, [, size]] = Object.entries(sizes).find(
    ([, [small, size]]) => small === base && quantity >= size,
  ) ?? [base, [base, 1]];
  return amountText({
    quantity: quantity / size,
    unit: unit as FoodItem["unit"],
  });
};
export const needText = ({
  quantity,
  unit,
  unknown,
}: Pick<Line, "quantity" | "unit" | "unknown">) =>
  quantity === null
    ? "No quantity given"
    : inUnits(quantity, unit) +
      (unknown ? ", and more without a quantity" : "");

type Tick = SharedBodies["tick"];
// A line stays ticked until more is needed than was bought.
export const covered = (line: Line, tick?: Tick) =>
  !!tick?.done &&
  (line.quantity ?? 0) <= (tick.quantity ?? 0) + 1e-6 &&
  line.unknown <= tick.unknown;
export const tickId = (week: string, line: Line) => week + "|" + line.key;

export type Fill = { add: Shared<"dish">[]; taken: number; past: number };
// Adds dishes to days from today on, where that meal is still free.
function fill(home: Home, dishes: Dish[], today: string): Fill {
  const place = (d: Dish) => d.day + d.slot;
  const used = new Set(planned(home).map((d) => place(d.body)));
  const ahead = dishes.filter((d) => d.day >= today);
  const add = ahead.filter((d) => !used.has(place(d)));
  return {
    add: add.map((body) => ({
      kind: "dish",
      id: crypto.randomUUID(),
      archived: false,
      body,
    })),
    taken: ahead.length - add.length,
    past: dishes.length - ahead.length,
  };
}
export const copyWeek = (
  home: Home,
  from: string,
  to: string,
  today: string,
): Fill => {
  const days = (Date.parse(to) - Date.parse(from)) / 86400000;
  return fill(
    home,
    inWeek(home, from).map((d) => ({
      ...d.body,
      day: shift(d.body.day, days),
    })),
    today,
  );
};
export const fillFrom = (
  home: Home,
  template: SharedBodies["template"],
  start: string,
  today: string,
): Fill =>
  fill(
    home,
    template.dishes.map(({ offset, ...d }) => ({
      ...d,
      day: shift(start, offset),
    })),
    today,
  );
// A template of the same name is replaced, which is how one is edited.
export function templateOf(
  home: Home,
  start: string,
  days: 1 | 7,
  title: string,
): Shared<"template"> {
  const same = sharedOf(home, "template").find(
    (t) =>
      !t.archived && t.body.title.toLowerCase() === title.trim().toLowerCase(),
  );
  return {
    kind: "template",
    id: same?.id ?? crypto.randomUUID(),
    archived: false,
    body: {
      title: title.trim(),
      days,
      dishes: planned(home)
        .filter(({ body: b }) => b.day >= start && b.day < shift(start, days))
        .map(({ body: { day, ...rest } }) => ({
          ...rest,
          offset: (Date.parse(day) - Date.parse(start)) / 86400000,
        })),
    },
  };
}
