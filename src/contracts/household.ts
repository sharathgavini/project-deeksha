// What two people share: planned meals, templates and what has been bought.
// Targets, logs and recipes stay in each account's own records.
import {
  above,
  clock,
  day,
  id,
  listOf,
  listOrNone,
  long,
  named,
  oneOf,
  orBlank,
  orNull,
  plain,
  shape,
  text,
  upTo,
  web,
  withOptional,
  yesNo,
  type Check,
} from "./checks.ts";
import { buyingId, whenMap, type Whens } from "./buying.ts";
import { slots, type MealType, type Placed } from "./meals.ts";
import {
  repeatId,
  repeating,
  validRepeating,
  weekdays,
  type Repeating,
} from "./repeats.ts";
import { foodItem, type FoodItem } from "./nutrition.ts";
import { areas } from "./plan.ts";

export type SharedEvent = {
  day: string;
  time: string;
  minutes: number | null;
  title: string;
  area: string;
  note: string;
};

export type Dish = Placed & {
  day: string;
  time: string;
  title: string;
  // The ingredients are for this many portions. A copy, so later edits to a
  // recipe never reach a planned meal. A dish can do without any.
  servings: number;
  items: FoodItem[];
  steps: string;
  link: string;
  note: string;
  // By account ID. Zero, or no entry, means not eating.
  portions: Record<string, number>;
  // No eggs, meat or fish. Absent means that nobody said.
  veg?: boolean;
};
export type SharedBodies = {
  list: { title: string; items: { label: string; done: boolean }[] };
  dish: Dish;
  // One day or a week of dishes, each placed by its distance from the first day.
  template: {
    title: string;
    days: 1 | 7;
    dishes: (Omit<Dish, "day"> & { offset: number })[];
  };
  // A meal of the day by its ID. The first six exist without one.
  slot: Omit<MealType, "id">;
  // A dish that comes back. A day of it that was changed or taken out is a dish
  // of its own.
  repeat: Omit<Dish, "day"> & Repeating;
  // The weekdays on which one person eats vegetarian, each set from a day on.
  // The ID is that of the account, and only that person can change it.
  vegDays: { sets: { from: string; days: number[] }[] };
  // When to buy each ingredient. One row, called "buying".
  buy: { when: Whens };
  // What was bought, in the base unit. More needed later opens the line again.
  tick: {
    week: string;
    done: boolean;
    quantity: number | null;
    unknown: number;
  };
  // A shared household activity (schedule details only; logs stay private).
  event: SharedEvent;
};
export type SharedKind = keyof SharedBodies;
export type PlannedKind = Exclude<SharedKind, "tick">;
export type Shared<K extends SharedKind = SharedKind> = {
  [P in K]: {
    kind: P;
    id: string;
    archived: boolean;
    body: SharedBodies[P];
    // Who saved it last.
    author?: number;
  };
}[K];
// What a person sends. The server knows who it is from, and ticks go apart.
export type SharedChange = {
  [K in PlannedKind]: Omit<Shared<K>, "author">;
}[PlannedKind];
export type Home = {
  id: number;
  rev: number;
  ticks: number;
  me: number;
  // Whether an invitation code is waiting to be used.
  inviting: boolean;
  members: { id: number; name: string }[];
  // The first week that is complete.
  from: string;
  // Everything else, and the meals and ticks from that week on.
  shared: Shared[];
};

const dish = {
  time: orBlank(clock),
  slot: oneOf(slots),
  title: named,
  servings: above(100),
  items: listOrNone(shape<FoodItem>(foodItem)),
  steps: long,
  link: orBlank(web),
  note: long,
  portions: ((v) =>
    plain(v) &&
    Object.keys(v).length <= 10 &&
    Object.entries(v).every(([k, n]) => /^\d{1,9}$/.test(k) && upTo(100)(n)) &&
    Object.values(v).some((n) => (n as number) > 0)) as Check,
};
// What dishes from before do not have.
const later = { meal: id, veg: yesNo };
const bodies: Record<PlannedKind, Check> = {
  list: shape<SharedBodies["list"]>({
    title: named,
    items: listOf(
      shape<{ label: string; done: boolean }>({ label: named, done: yesNo }),
    ),
  }),
  dish: withOptional<Dish>({ ...dish, day }, later),
  template: (v) =>
    shape<SharedBodies["template"]>({
      title: named,
      days: oneOf([1, 7]),
      dishes: listOf(
        withOptional<SharedBodies["template"]["dishes"][number]>(
          { ...dish, offset: (n) => Number.isInteger(n) && n >= 0 },
          later,
        ),
      ),
    })(v) && v.dishes.every((d: { offset: number }) => d.offset < v.days),
  repeat: (v) =>
    withOptional<SharedBodies["repeat"]>({ ...dish, ...repeating }, later)(v) &&
    validRepeating(v),
  vegDays: shape<SharedBodies["vegDays"]>({
    sets: (v) =>
      Array.isArray(v) &&
      v.length <= 400 &&
      v.every(
        shape<{ from: string; days: number[] }>({ from: day, days: weekdays }),
      ) &&
      v.every((s, i) => !i || v[i - 1].from < s.from),
  }),
  buy: shape<SharedBodies["buy"]>({ when: whenMap }),
  slot: shape<SharedBodies["slot"]>({
    name: named,
    order: upTo(1000),
    hidden: oneOf([true, false]),
  }),
  event: shape<SharedBodies["event"]>({
    day,
    time: orBlank(clock),
    minutes: orNull((n) => Number.isInteger(n) && n >= 1 && n <= 1440),
    title: named,
    area: oneOf(areas),
    note: long,
  }),
};
const only = ["kind", "id", "archived", "body"];
export const validShared = (input: unknown): input is SharedChange[] =>
  Array.isArray(input) &&
  input.length > 0 &&
  input.length <= 100 &&
  input.every(
    (c) =>
      plain(c) &&
      Object.keys(c).every((k) => only.includes(k)) &&
      typeof c.kind === "string" &&
      Object.hasOwn(bodies, c.kind) &&
      (c.kind === "repeat" ? repeatId : id)(c.id) &&
      (c.kind !== "buy" || c.id === buyingId) &&
      typeof c.archived === "boolean" &&
      bodies[c.kind as PlannedKind](c.body),
  ) &&
  new Set(input.map((c) => c.kind + "/" + c.id)).size === input.length;

const tick = shape<SharedBodies["tick"]>({
  week: day,
  done: oneOf([true, false]),
  quantity: orNull(upTo(1e9)),
  unknown: (n) => Number.isInteger(n) && n >= 0 && n <= 1000,
});
export type TickRequest = {
  home: number;
  id: string;
  body: SharedBodies["tick"];
  // One open page, and how many taps it has made.
  client: string;
  n: number;
};
export const validTick = (b: Record<string, unknown>): b is TickRequest =>
  Number.isSafeInteger(b.home) &&
  text(300)(b.id) &&
  !!b.id &&
  tick(b.body) &&
  id(b.client) &&
  typeof b.n === "number" &&
  Number.isInteger(b.n) &&
  b.n > 0 &&
  b.n < 2 ** 31;
