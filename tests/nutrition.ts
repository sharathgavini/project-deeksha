import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { schema } from "../src/planner.ts";
import {
  trackSchema,
  missingRefs,
  readRecords,
  writeRecords,
} from "../src/track.ts";
import { mediaSchema } from "../src/media.ts";
import {
  refsOf,
  validChanges,
  type FoodItem,
  type Rec,
} from "../src/trackTypes.ts";
import {
  amountText,
  compare,
  dayFood,
  followsPortions,
  originOf,
  portionsOf,
  recent,
  scale,
  targetOn,
  total,
  valueText,
} from "../web/nutrition.ts";
import { sampleFood } from "../scripts/sample.ts";

const today = "2026-12-26";
const make = <K extends Rec["kind"]>(
  kind: K,
  id: string,
  body: Rec<K>["body"],
  parent: string | null = null,
) => ({ kind, id, parent, archived: false, body }) as Rec<K>;
const unknown = {
  kcal: null,
  protein: null,
  carbs: null,
  fat: null,
  fibre: null,
};
const food = (name: string, patch: Partial<FoodItem> = {}): FoodItem => ({
  name,
  quantity: null,
  unit: "g",
  ...unknown,
  ...patch,
});
const oats = food("Rolled oats", {
  quantity: 50,
  kcal: 190,
  protein: 6.5,
  carbs: 33,
  fat: 3.5,
  fibre: 5,
});
const milk = food("Milk", {
  quantity: 200,
  unit: "ml",
  kcal: 124,
  protein: 6.4,
  carbs: 9.6,
  fat: 6.2,
  fibre: 0,
});
const cinnamon = food("Cinnamon");
const porridge = make("recipe", "porridge", {
  title: "Porridge",
  servings: 1,
  prep: 2,
  cook: 8,
  items: [oats, milk, cinnamon],
  steps: "Simmer for eight minutes.",
  diet: "Vegetarian",
  storage: "Keeps for a day in the fridge.",
  link: "",
  clip: "",
});
const meal = (id: string, items: FoodItem[], patch = {}) =>
  make(
    "meal",
    id,
    {
      day: today,
      time: "07:45",
      slot: "Breakfast",
      title: "Porridge",
      portions: 1,
      items,
      steps: porridge.body.steps,
      note: "",
      ...patch,
    },
    "porridge",
  );
const eaten = (id: string, items: any[], parent: string | null, patch = {}) =>
  make(
    "food",
    id,
    {
      day: today,
      time: "08:00",
      slot: "Breakfast",
      title: "Porridge",
      portions: 1,
      items,
      note: "",
      ...patch,
    },
    parent,
  );
const drink = (id: string, patch = {}) =>
  make("drink", id, {
    day: today,
    time: "",
    title: "Water",
    ml: null,
    sodium: null,
    potassium: null,
    magnesium: null,
    note: "",
    ...patch,
  });
const pill = (id: string, patch = {}) =>
  make("supplement", id, {
    day: today,
    time: "",
    title: "Vitamin D3",
    quantity: 1,
    unit: "tablet",
    note: "",
    ...patch,
  });
const target = (id: string, from: string, patch = {}) =>
  make("intake", id, { from, ...unknown, water: null, note: "", ...patch });

test("food records keep units and never turn a blank into zero", () => {
  const good: Rec[] = [
    porridge,
    meal("m", [oats]),
    eaten("f", [{ ...oats, instead: "Millet" }], "m"),
    eaten("g", [food("Banana")], null),
    drink("d", { ml: 250 }),
    drink("e", { title: "Electrolyte tablet", sodium: 0 }),
    pill("s"),
    pill("t", { quantity: null, unit: "IU" }),
    target("i", today, { kcal: 2200 }),
    target("w", today, { water: 2500 }),
  ];
  for (const r of good) assert(validChanges([r]), r.kind + " " + r.id);
  const bad: [Rec, object][] = [
    [good[0], { servings: 0 }],
    [good[0], { items: [] }],
    [good[0], { title: " " }],
    [good[0], { clip: "move:squat" }],
    [good[0], { link: "javascript:alert(1)" }],
    [good[0], { items: [{ ...oats, quantity: 0 }] }],
    [good[0], { items: [{ ...oats, kcal: -1 }] }],
    [good[0], { items: [{ ...oats, kcal: "190" }] }],
    [good[0], { items: [{ ...oats, fibre: undefined }] }],
    [good[0], { items: [{ ...oats, unit: "handful" }] }],
    // A recipe is what it is. Only what was planned or eaten can swap.
    [good[0], { items: [{ ...oats, instead: "Millet" }] }],
    [good[1], { portions: 0 }],
    [good[1], { slot: "Brunch" }],
    [good[2], { day: "2026-02-30" }],
    [good[4], { ml: null }],
    [good[4], { ml: -5 }],
    [good[6], { unit: "g/kg" }],
    [good[6], { quantity: 0 }],
    [good[8], { kcal: null }],
  ];
  for (const [r, patch] of bad)
    assert(
      !validChanges([{ ...r, body: { ...r.body, ...patch } }]),
      r.kind + JSON.stringify(patch),
    );
  // A meal can stand alone, and its parent is always the right kind.
  assert(validChanges([{ ...meal("m", [oats]), parent: null }]));
  assert(!validChanges([{ ...porridge, parent: "other" }]));
  const clip = "file:00000000-0000-4000-8000-000000000000";
  assert.deepEqual(
    refsOf([{ ...porridge, body: { ...porridge.body, clip } } as Rec]),
    [{ kind: "media", id: clip.slice(5) }],
  );
});

test("a recipe scales from one portion to two", () => {
  const before = structuredClone(porridge);
  const two = portionsOf(porridge.body, 2);
  assert.deepEqual(
    two.map((i) => i.quantity),
    [100, 400, null],
  );
  assert.deepEqual(two.map(amountText), ["100 g", "400 ml", ""]);
  assert.equal(two[0].kcal, 380);
  assert.equal(two[0].protein, 13);
  assert.equal(two[1].fibre, 0, "A known zero stays zero");
  assert.equal(two[2].kcal, null, "An unknown stays unknown");
  assert.deepEqual(porridge, before, "Scaling never touches the recipe");
  // A recipe that yields four, cooked for one and a half.
  const four = { ...porridge.body, servings: 4 };
  assert.equal(portionsOf(four, 1.5)[0].quantity, 18.75);
  assert.equal(portionsOf(four, 4)[0].quantity, 50);
  // Small amounts never round away to nothing.
  const pinch = scale([food("Saffron", { quantity: 0.01 })], 1 / 300);
  assert(pinch[0].quantity! > 0);
  assert.equal(amountText(pinch[0]), "0.000033 g");
  assert(validChanges([meal("m", pinch)]));
  assert.equal(
    amountText(food("Egg", { quantity: 0.3333, unit: "piece" })),
    "0.33 piece",
  );
  assert.equal(
    amountText(food("Egg", { quantity: 2, unit: "piece" })),
    "2 pieces",
  );
  assert.equal(amountText(food("Rice", { quantity: 1, unit: "cup" })), "1 cup");
});

test("totals add what is known and count what is missing", () => {
  const sum = total([oats, milk, cinnamon]);
  assert.deepEqual(sum.kcal, { value: 314, missing: 1 });
  assert.deepEqual(sum.protein, { value: 12.9, missing: 1 });
  assert.deepEqual(sum.fibre, { value: 5, missing: 1 });
  assert.deepEqual(total([cinnamon]).kcal, { value: null, missing: 1 });
  assert.deepEqual(total([]).kcal, { value: null, missing: 0 });
  assert.deepEqual(total([milk]).fibre, { value: 0, missing: 0 });
  assert.equal(valueText("kcal", 313.6), "314 kcal");
  assert.equal(valueText("protein", 12.94), "12.9 g");
  assert.equal(valueText("protein", 0), "0 g");
  assert.equal(valueText("protein", null), "Unknown");
  // Only two complete figures can be compared.
  const same = total([oats, milk]);
  assert.equal(compare(same.kcal, total([oats]).kcal), 124);
  assert.equal(compare(same.kcal, same.kcal), 0);
  assert.equal(compare(sum.kcal, same.kcal), null);
  assert.equal(compare(same.kcal, total([]).kcal), null);
});

test("a substitution changes only what was eaten", () => {
  const plan = meal("m", portionsOf(porridge.body, 2), { portions: 2 });
  const kept = structuredClone([porridge, plan]);
  const swap = {
    ...food("Oat milk", { quantity: 300, unit: "ml", kcal: 138 }),
    instead: "Milk",
  };
  const log = eaten("f", [plan.body.items[0], swap], "m", { portions: 2 });
  const records: Rec[] = [porridge, plan, log];
  const day = dayFood(records, today);
  assert.deepEqual(day.planned.kcal, { value: 628, missing: 1 });
  assert.deepEqual(day.eaten.kcal, { value: 518, missing: 0 });
  assert.deepEqual(day.eaten.protein, { value: 13, missing: 1 });
  assert.deepEqual([porridge, plan], kept);
  // Editing or archiving the recipe later leaves both as they were.
  const edited = {
    ...porridge,
    archived: true,
    body: { ...porridge.body, servings: 3, items: [milk] },
  };
  assert.deepEqual(dayFood([edited, plan, log], today), day);
  // Archived records leave the day, and other days do not count.
  assert.deepEqual(
    dayFood([plan, { ...log, archived: true }], today).eaten.kcal,
    { value: null, missing: 0 },
  );
  assert.deepEqual(dayFood(records, "2026-12-25").planned.kcal, {
    value: null,
    missing: 0,
  });
});

test("only food from a recipe or plan follows the portions", () => {
  const toast = food("Toast", { quantity: 50, kcal: 135 });
  const swap = { ...food("Oat milk"), instead: "Milk" };
  const marked = { ...oats, portioned: true as const };
  const plan = (items: FoodItem[], origin?: string) =>
    meal("m", items, origin && { origin });
  const log = (items: any[], origin?: string, parent: string | null = "m") =>
    eaten("f", items, parent, origin && { origin });
  const recipe = plan([marked, toast], "recipe");

  // The record says it itself, even with nothing of the recipe left.
  assert.deepEqual(
    followsPortions(log([marked, toast, swap], "plan"), recipe),
    [true, false, false],
  );
  assert.deepEqual(followsPortions(log([toast], "plan"), plan([toast])), [
    false,
  ]);
  assert.deepEqual(followsPortions(plan([oats], "recipe"), porridge), [false]);
  assert.equal(originOf(log([toast], "recipe", null)), "recipe");
  assert.equal(originOf(log([toast], "typed", null)), "typed");

  // Saved with marks but before the origin.
  assert.deepEqual(followsPortions(log([marked, toast])), [true, false]);
  assert.equal(originOf(log([marked], undefined, null)), "recipe");
  // A plan that knows its added food settles it for an older log.
  assert.deepEqual(followsPortions(log([toast]), recipe), [false]);

  // Older still: only what the source has as well.
  assert.deepEqual(followsPortions(plan([oats, toast, swap]), porridge), [
    true,
    false,
    false,
  ]);
  assert.deepEqual(followsPortions(log([oats, toast]), plan([oats])), [
    true,
    false,
  ]);
  assert.equal(originOf(plan([oats])), "recipe");
  assert.equal(originOf(log([oats])), "plan");
  // Typed by hand, with nothing to follow.
  assert.deepEqual(followsPortions(log([oats], undefined, null)), [false]);
  assert.equal(originOf(log([oats], undefined, null)), "typed");

  assert(validChanges([recipe, log([toast], "plan")]));
  assert(validChanges([log([toast], "typed", null)]));
  assert(!validChanges([plan([oats], "plan")]));
  assert(!validChanges([log([oats], "shop")]));
  assert(!validChanges([plan([{ ...oats, portioned: false } as any])]));
  assert(
    !validChanges([
      { ...porridge, body: { ...porridge.body, items: [marked] } } as Rec,
    ]),
  );
});

test("hydration, electrolytes and supplements are counted apart", () => {
  const records: Rec[] = [
    drink("d1", { ml: 500 }),
    drink("d2", { ml: 250, sodium: 300, potassium: 0 }),
    drink("d3", { title: "Salt capsule", sodium: 215 }),
    { ...drink("d4", { ml: 999 }), archived: true },
    drink("d5", { ml: 100, day: "2026-12-25" }),
    pill("s1"),
    pill("s2", { day: "2026-12-25", title: "Omega 3", unit: "capsule" }),
  ];
  const day = dayFood(records, today);
  assert.deepEqual(day.water, { value: 750, missing: 1 });
  assert.deepEqual(day.sodium, { value: 515, missing: 1 });
  assert.deepEqual(day.potassium, { value: 0, missing: 2 });
  assert.deepEqual(day.magnesium, { value: null, missing: 3 });
  assert.deepEqual(
    day.supplements.map((s) => s.id),
    ["s1"],
  );
  assert.deepEqual(dayFood([], today).water, { value: null, missing: 0 });
  // Ready to log again: each different entry once, the latest first.
  const again = recent(
    [...records, pill("s3", { day: "2026-12-24" })],
    "supplement",
  );
  assert.deepEqual(
    again.map((r) => r.id),
    ["s1", "s2"],
  );
  assert.equal(recent(records, "drink").length, 4);
});

test("the daily target in force is the latest one that has started", () => {
  const records: Rec[] = [
    target("a", "2026-12-01", { kcal: 2200, protein: 110 }),
    target("b", "2026-12-20", { kcal: 2000 }),
    target("c", "2027-01-02", { kcal: 1800 }),
  ];
  assert.equal(targetOn(records, today)?.id, "b");
  assert.equal(targetOn(records, today)?.body.protein, null);
  assert.equal(targetOn(records, "2026-12-19")?.id, "a");
  assert.equal(targetOn(records, "2026-11-30"), undefined);
});

test("food records persist by owner and keep a planned meal after edits", async () => {
  const db = new PGlite();
  await db.exec(
    "CREATE TABLE users(id serial primary key,name text,rev int default 0,data jsonb);CREATE TABLE sessions(owner int,token text,expires timestamptz);INSERT INTO users(name) VALUES('a'),('b')",
  );
  for (const sql of [...schema, ...trackSchema, ...mediaSchema])
    await db.query(sql);
  const write = async (owner: number, rev: number, changes: Rec[]) => {
    assert(validChanges(changes));
    return (await db.query(writeRecords, [JSON.stringify(changes), owner, rev]))
      .rows.length;
  };
  const read = async (owner: number) =>
    ((await db.query(readRecords, [owner])).rows[0] as any).records as Rec[];
  const plan = meal("m", portionsOf(porridge.body, 2), { portions: 2 });
  assert.equal(await write(1, 0, [porridge]), 1);
  assert.equal(await write(1, 1, [plan]), 1);
  assert.equal(
    await write(1, 2, [
      eaten("f", plan.body.items, "m"),
      drink("d", { ml: 1 }),
    ]),
    1,
  );
  const edited = { ...porridge, body: { ...porridge.body, items: [milk] } };
  assert.equal(await write(1, 3, [edited as Rec]), 1);
  assert.equal(
    await write(1, 3, [edited as Rec]),
    0,
    "A stale save is refused",
  );
  const stored = await read(1);
  assert.deepEqual(
    stored.find((r) => r.id === "m"),
    plan,
  );
  assert.deepEqual(await read(2), []);
  // Another account can neither plan this recipe nor log this meal.
  await assert.rejects(write(2, 0, [plan]));
  await assert.rejects(write(2, 0, [eaten("f", [oats], "m")]));
  const clip = "file:00000000-0000-4000-8000-000000000000";
  const refs = refsOf([
    { ...porridge, body: { ...porridge.body, clip } } as Rec,
  ]);
  assert.equal(
    (await db.query(missingRefs, [JSON.stringify(refs), 2])).rows.length,
    1,
  );
  await db.close();
});

test("the synthetic food history is valid, linked and has gaps", () => {
  const records = sampleFood(today);
  assert(validChanges(records));
  const ids = new Set(records.map((r) => r.kind + "/" + r.id));
  for (const r of records)
    if (r.parent)
      assert(ids.has((r.kind === "meal" ? "recipe/" : "meal/") + r.parent));
  const recipes = records.filter((r) => r.kind === "recipe");
  const complete = recipes.filter(
    (r) => total(r.body.items).kcal.missing === 0,
  );
  assert(complete.length && complete.length < recipes.length);
  assert(
    records.some(
      (r) => r.kind === "food" && r.body.items.some((i) => i.instead),
    ),
  );
  const week = dayFood(records, today);
  assert(week.target && week.meals.length);
});
