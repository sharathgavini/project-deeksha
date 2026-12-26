import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { schema, read } from "../src/planner.ts";
import { trackSchema, readRecords, writeBoth } from "../src/track.ts";
import { mediaSchema } from "../src/media.ts";
import {
  adjust,
  defaults,
  routine,
  type Data,
  type Item,
} from "../web/plan.ts";
import {
  attachments,
  copyWeek,
  empty,
  gaps,
  monday,
  resolve,
  shift,
  swap,
  templateDay,
  unchanged,
  weekOf,
} from "../web/week.ts";
import { planFrom, type Rec } from "../web/track.ts";
import { sampleRoutine } from "../scripts/sample.ts";

// Monday to Sunday, planned from the Saturday before.
const from = "2026-12-21",
  to = "2026-12-28",
  today = "2026-12-26";
const block: Item = {
  id: "5f0c2a9e-office",
  title: "Office",
  area: "Planner",
  date: from,
  time: "10:30",
  status: "Done",
  note: "Finished the review",
  kind: "block",
  timing: { minutes: 420 },
};
const last = (): Data => {
  const monday = routine(from, "Minimum").map((i) => ({
    ...i,
    status: "Done" as const,
    note: "Felt good",
  }));
  return {
    items: [
      ...monday,
      ...routine("2026-12-22", "Normal"),
      block,
      { ...block, id: "task", kind: undefined, title: "Pay bill" },
      { ...block, id: "goal", kind: "goal", title: "Ride 100 km" },
    ],
    modes: { [from]: "Minimum", "2026-12-29": "Recovery" },
  };
};
const ids = (items: Item[]) => items.map((i) => i.id);
const find = (items: Item[], id: string) => items.find((i) => i.id === id)!;

test("weeks run from Monday across a year end", () => {
  assert.equal(monday("2026-12-27"), from);
  assert.equal(monday("2026-12-28"), to);
  assert.deepEqual(weekOf(to).slice(3, 5), ["2026-12-31", "2027-01-01"]);
  assert.equal(shift("2028-03-01", -1), "2028-02-29");
});

test("copying a week brings its blocks without logs, tasks or old modes", () => {
  const data = last();
  const draft = copyWeek(data, [], empty, from, to, today);
  const { items, added } = resolve(data, draft);
  assert.equal(added.length, data.items.length - 2);
  assert(added.every((i) => i.status === "Pending" && i.note === ""));
  assert(added.every((i) => i.date === to || i.date === "2026-12-29"));
  assert(!added.some((i) => ["Pay bill", "Ride 100 km"].includes(i.title)));
  // A reduced source day comes back in full. A reduced target day stays so.
  assert.equal(find(added, to + "-3").title, "Study · 90 min");
  assert.equal(find(added, "2026-12-29-3").title, "Study · optional");
  // Same identity as the template, so neither can add the other's blocks.
  assert.deepEqual(routine(to, "Normal", items).length - items.length, 0);
  // Copying again, from either week, adds nothing.
  assert.deepEqual(copyWeek(data, [], draft, from, to, today), draft);
  const saved = { ...data, items };
  assert(unchanged(copyWeek(saved, [], empty, from, to, today), saved, []));
  // A copy of a copy keeps one identity per day.
  const next = shift(to, 7);
  const third = resolve(saved, copyWeek(saved, [], empty, to, next, today));
  assert.equal(third.added.length, added.length);
  assert(ids(third.added).includes("copy-" + next + "-" + block.id));
  assert.deepEqual(data, last());
});

test("a copy leaves existing blocks, manual moves and past days alone", () => {
  const data = last();
  const moved: Item = {
    ...find(routine(to, "Normal"), to + "-1"),
    date: "2026-12-30",
    time: "07:00",
    kind: "custom",
  };
  const done = {
    ...find(routine(to, "Normal"), to + "-4"),
    status: "Done" as const,
  };
  const office = { ...block, id: "typed-by-hand", date: to, note: "Mine" };
  data.items.push(moved, done, office);
  const { items, added } = resolve(
    data,
    copyWeek(data, [], empty, from, to, today),
  );
  for (const kept of [moved, done, office])
    assert.equal(find(items, kept.id), kept);
  assert(
    !added.some(
      (i) =>
        i.title === "Office" || (i.title === "Gym with wife" && i.date === to),
    ),
  );
  // Midweek, days already gone get nothing.
  const late = resolve(data, copyWeek(data, [], empty, from, to, "2026-12-29"));
  assert(late.added.every((i) => i.date >= "2026-12-29"));
});

test("swapping exchanges two slots, fits the day and undoes itself", () => {
  const data = last();
  const draft = templateDay(
    { ...data, modes: { ...data.modes, "2026-12-31": "Minimum" } },
    templateDay(data, empty, "2026-12-30", defaults("Work")),
    "2026-12-31",
    defaults("Rest"),
  );
  const now = {
    ...data,
    modes: { ...data.modes, "2026-12-31": "Minimum" as const },
  };
  const pick = (id: string, d = draft) => find(resolve(now, d).items, id);
  const [ride, study] = ["2026-12-30-0", "2026-12-31-3"];
  assert.equal(pick(study).title, "Study · 20 min");
  const swapped = swap(now, draft, ride, study);
  assert.deepEqual(
    [pick(ride, swapped).date, pick(ride, swapped).time],
    ["2026-12-31", "17:30"],
  );
  // Study leaves the reduced day and gets its full length back.
  assert.equal(pick(study, swapped).title, "Study · 90 min");
  assert.equal(pick(study, swapped).time, "05:30");
  assert.equal(pick(study, swapped).kind, "custom");
  assert.deepEqual(swap(now, swapped, ride, study), draft);
  // Saved blocks can be swapped too. One finished meanwhile stays put.
  const saved = { ...now, items: resolve(now, draft).items };
  const later = swap(saved, empty, ride, study);
  assert.equal(resolve(saved, later).changed.length, 2);
  const done = {
    ...saved,
    items: saved.items.map((i) =>
      i.id === ride ? { ...i, status: "Done" as const } : i,
    ),
  };
  assert.equal(find(resolve(done, later).items, ride), find(done.items, ride));
  assert.equal(swap(done, empty, ride, study), empty);
});

test("gaps name missing, clashing and free time for each day", () => {
  const data = last();
  const slots = defaults("Rest");
  const day = routine(to, "Normal");
  const all = (items: Item[], extra: Item[] = []) =>
    gaps(to, [...items, ...extra], items, "Normal", slots);
  assert.deepEqual(gaps(to, [], [], "Normal", slots), {
    missing: ["everything"],
    clashes: [],
    free: [],
  });
  assert.deepEqual(all(day).missing, []);
  assert.deepEqual(all(day).free, ["06:30–09:00", "10:30–17:30"]);
  assert.deepEqual(all(day.filter((i) => !/-[37]$/.test(i.id))).missing, [
    "Study",
    "Sleep",
  ]);
  // Moved on purpose is not missing, nor is optional study.
  const elsewhere = day.map((i) =>
    i.id.endsWith("-5") ? { ...i, date: "2026-12-30" } : i,
  );
  assert.deepEqual(
    gaps(
      to,
      elsewhere.filter((i) => i.date === to),
      elsewhere,
      "Normal",
      slots,
    ).missing,
    [],
  );
  const recovery = day.filter((i) => !/-[36]$/.test(i.id));
  assert.deepEqual(gaps(to, recovery, recovery, "Recovery", slots).missing, []);
  const interview: Item = {
    ...block,
    id: "round-1",
    title: "System design",
    date: to,
    time: "10:00",
    timing: { minutes: 60 },
    status: "Pending",
  };
  assert.deepEqual(all(day, [interview]).clashes, [
    "Gym with wife and System design",
  ]);
  assert.equal(data.items.length, last().items.length);
});

test("a confirmed week lands once, with routines but no logs", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "CREATE TABLE users(id serial primary key,name text,rev int default 0,data jsonb);CREATE TABLE sessions(owner int,token text,expires timestamptz);INSERT INTO users(name) VALUES('a');INSERT INTO sessions VALUES(1,'t',now()+interval '1 day')",
    );
    for (const sql of [...schema, ...trackSchema, ...mediaSchema])
      await db.query(sql);
    const state = async () => ({
      ...(await db.query<any>(read, ["t"])).rows[0],
      records: (await db.query<any>(readRecords, [1])).rows[0].records as Rec[],
    });
    const data = last();
    const gym = find(data.items, from + "-1");
    const library = sampleRoutine.find(
      (r) => r.kind === "routine",
    ) as Rec<"routine">;
    const plan = planFrom(library, sampleRoutine, gym);
    const log: Rec = {
      kind: "progress",
      id: plan.id + "-1",
      parent: plan.id,
      archived: false,
      body: { step: "1", state: "Done", actual: "10 min", note: "", day: from },
    };
    const both = (items: Item[], changes: Rec[], rev: number) =>
      db.query<any>(writeBoth, [
        JSON.stringify({ items, modes: data.modes }),
        1,
        rev,
        JSON.stringify(changes),
      ]);
    await both(data.items, [...sampleRoutine, plan], 0);
    await both([], [log], 1);
    const before = await state();
    const draft = copyWeek(before.data, before.records, empty, from, to, today);
    const { added, changed } = resolve(before.data, draft);
    const plans = attachments(before.data, before.records, draft);
    assert.deepEqual(
      plans.map((r: Rec) => [r.kind, r.parent, (r.body as any).entry]),
      [["plan", library.id, to + "-1"]],
    );
    assert.notEqual(plans[0].id, plan.id);
    assert.equal((await both([...added, ...changed], plans, 2)).rows.length, 1);
    // The second confirm of the same draft is refused as a whole.
    assert.equal((await both([...added, ...changed], plans, 2)).rows.length, 0);
    const after = await state();
    assert.equal(
      after.data.items.length,
      before.data.items.length + added.length,
    );
    assert.equal(
      after.records.filter((r: Rec) => r.kind === "progress").length,
      1,
    );
    assert(
      unchanged(
        copyWeek(after.data, after.records, empty, from, to, today),
        after.data,
        after.records,
      ),
    );
    assert(unchanged(draft, after.data, after.records));
    // A clash in the records leaves the entries alone too.
    const extra = { ...block, id: "extra", date: to };
    await assert.rejects(
      both([extra], [{ ...plans[0], id: "second-plan" }], after.rev),
    );
    assert.deepEqual(await state(), after);
  } finally {
    await db.close();
  }
});

test("a week that already has blocks still gets last week's routines", () => {
  const data = last();
  data.items.push(...routine(to, "Normal"));
  const source = sampleRoutine.find(
    (r) => r.kind === "routine",
  ) as Rec<"routine">;
  const plan = planFrom(source, sampleRoutine, find(data.items, from + "-1"));
  const records: Rec[] = [...sampleRoutine, plan];
  const draft = copyWeek(data, records, empty, from, to, today);
  const made = attachments(data, records, draft);
  assert.equal(made.length, 1);
  // A block with its own routine keeps it.
  assert.deepEqual(attachments(data, [...records, ...made], draft), []);
  // An archived routine still copies the saved steps.
  const archived = records.map((r) =>
    r.id === source.id ? { ...r, archived: true } : r,
  );
  const [copy] = attachments(data, archived, draft) as Rec<"plan">[];
  assert.deepEqual(copy.body.steps, plan.body.steps);
  assert.equal(copy.body.day, to);
  assert.equal(adjust(data.items[0], "Normal"), data.items[0]);
});
