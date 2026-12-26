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
  held,
  leaveOut,
  monday,
  resolve,
  shift,
  swap,
  templateDay,
  unchanged,
  weekOf,
  type Draft,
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

test("a swap waits as a pair when either side changed elsewhere", () => {
  const data = { ...last(), items: routine(to, "Normal") };
  const [ride, gym, study] = ["-0", "-1", "-3"].map((key) => to + key);
  const draft = swap(data, empty, ride, gym);
  const change = (id: string, with_: Partial<Item>, base = data): Data => ({
    ...base,
    items: base.items.map((i) => (i.id === id ? { ...i, ...with_ } : i)),
  });
  assert.equal(resolve(data, draft).changed.length, 2);
  assert.deepEqual(held(data, draft), []);
  for (const id of [ride, gym])
    for (const other of [
      { status: "Done" as const },
      { status: "Skipped" as const },
      { date: "2027-01-06" },
      { time: "12:00" },
      { title: "Something else" },
      { timing: { minutes: 15 } },
    ]) {
      const latest = change(id, other);
      const { items, changed } = resolve(latest, draft);
      assert.deepEqual(changed, [], id + JSON.stringify(other));
      assert.deepEqual(items, latest.items);
      assert.deepEqual(
        held(latest, draft).map((g) => ids(g).sort()),
        [[ride, gym]],
      );
      assert(!unchanged(draft, latest, []));
    }
  // A note does not affect the swap, and is kept.
  const noted = resolve(change(gym, { note: "Bring towel" }), draft);
  assert.equal(noted.changed.length, 2);
  assert.equal(find(noted.items, gym).note, "Bring towel");
  // The database may return the same length with its fields in another order.
  const timed = change(gym, { timing: { minutes: 60, normal: 90 } });
  const reordered = change(gym, { timing: { normal: 90, minutes: 60 } });
  const kept = swap(timed, empty, ride, gym);
  assert.deepEqual(held(reordered, kept), []);
  // Three blocks swapped in turn wait together. Others still move.
  const chain = swap(data, draft, gym, study);
  assert.equal(resolve(data, chain).changed.length, 3);
  const both = swap(data, chain, to + "-4", to + "-5");
  const latest = change(study, { status: "Done" });
  assert.deepEqual(ids(resolve(latest, both).changed), [to + "-4", to + "-5"]);
  assert.deepEqual(ids(held(latest, both)[0]).sort(), [ride, gym, study]);
  // Swapping again after a look uses the latest times.
  const later = change(gym, { time: "12:00" });
  const again = resolve(later, swap(later, draft, ride, gym));
  assert.equal(find(again.items, ride).time, "12:00");
  assert.equal(find(again.items, gym).time, find(data.items, ride).time);
  // A swap that already landed, though the reply was lost, is not a conflict.
  const landed = { ...data, items: resolve(data, draft).items };
  assert.deepEqual(held(landed, draft), []);
  assert(unchanged(draft, landed, []));
});

test("a new block and a saved one wait together too", () => {
  const data = { ...last(), items: routine(to, "Normal").slice(0, 1) };
  const ride = to + "-0",
    gym = to + "-1";
  const added = templateDay(data, empty, to, defaults("No ride"));
  const draft = swap(data, added, ride, gym);
  const done: Data = {
    ...data,
    items: [{ ...data.items[0], status: "Done" }],
  };
  assert.equal(held(done, draft).length, 1);
  // The new block goes back to its own time rather than doubling up.
  const back = find(resolve(done, draft).items, gym);
  assert.equal(back.time, find(resolve(data, added).items, gym).time);
  assert.deepEqual(held(done, leaveOut(draft, ride)).length, 0);
});

test("a copy only matches blocks that repeat", () => {
  const data = last();
  const study = { ...block, id: "study", title: "Revise", time: "18:00" };
  const source: Rec[] = [
    {
      kind: "topic",
      id: "topic",
      parent: null,
      archived: false,
      body: { title: "Sets" } as any,
    },
    {
      kind: "study",
      id: "link",
      parent: "topic",
      archived: false,
      body: { entry: study.id },
    },
  ];
  const id = "copy-" + to + "-" + study.id;
  for (const kind of ["goal", undefined] as const) {
    const other = { ...study, id: "other", kind, date: to };
    const now = { ...data, items: [...data.items, study, other] };
    const draft = copyWeek(now, source, empty, from, to, today);
    assert(ids(draft.added).includes(id), String(kind));
    assert.equal(draft.sources[other.id], undefined);
    assert.deepEqual(
      attachments(now, source, draft).map((r) => (r.body as any).entry),
      [id],
    );
    // Saved, the copy is still recognised.
    const saved = { ...now, items: resolve(now, draft).items };
    assert(
      ids(copyWeek(saved, source, empty, from, to, today).added).length === 0,
    );
  }
  // Preparation for an interview is not the usual block either.
  const prep = { ...study, id: "prep-block", date: to };
  const now = { ...data, items: [...data.items, study, prep] };
  const linked: Rec[] = [
    ...source,
    {
      kind: "prep",
      id: "prep",
      parent: "round",
      archived: false,
      body: { entry: prep.id } as any,
    },
  ];
  assert(ids(copyWeek(now, linked, empty, from, to, today).added).includes(id));
  // An ID now used by a goal is left alone.
  const taken = { ...study, id, kind: "goal" as const, date: to };
  const reused = { ...data, items: [...data.items, study, taken] };
  const draft = copyWeek(reused, source, empty, from, to, today);
  assert.equal(draft.sources[id], undefined);
  assert(!ids(draft.added).includes(id));
  // Nor does a goal stand in for a missing block.
  const goal = { ...study, title: "Study", kind: "goal" as const, date: to };
  const day = routine(to, "Normal").filter((i) => i.id !== to + "-3");
  assert.deepEqual(
    gaps(to, [...day, goal], day, "Normal", defaults("Rest")).missing,
    ["Study"],
  );
});

test("a clash shows whichever entry comes first and has a length", () => {
  const long = { ...block, title: "Office", status: "Pending" as const };
  const short = { ...long, id: "call", title: "Call", timing: undefined };
  const other = { ...short, id: "pay", title: "Pay" };
  const clashes = (...day: Item[]) =>
    gaps(from, day, day, "Normal", []).clashes.map((c) =>
      c.split(" and ").sort(),
    );
  assert.deepEqual(clashes(long, short), [["Call", "Office"]]);
  assert.deepEqual(clashes(short, long), [["Call", "Office"]]);
  assert.deepEqual(clashes(short, other), [["Call", "Pay"]]);
  assert.equal(clashes(short, long, other).length, 3);
  // Inside a block, but not at its end.
  assert.equal(clashes({ ...short, time: "12:00" }, long).length, 1);
  assert.equal(clashes({ ...short, time: "17:30" }, long).length, 0);
});

test("copied routines and topics only go to blocks of the target week", () => {
  const slot = "-1";
  const gym = { ...find(last().items, from + slot) };
  const routineOf = sampleRoutine.find(
    (r) => r.kind === "routine",
  ) as Rec<"routine">;
  const records: Rec[] = [
    ...sampleRoutine,
    planFrom(routineOf, sampleRoutine, gym),
    {
      kind: "topic",
      id: "topic",
      parent: null,
      archived: false,
      body: { title: "Sets" } as any,
    },
    {
      kind: "study",
      id: "link",
      parent: "topic",
      archived: false,
      body: { entry: gym.id },
    },
  ];
  const usual = find(routine(to, "Normal"), to + slot);
  const prep: Rec = {
    kind: "prep",
    id: "prep",
    parent: "round",
    archived: false,
    body: { entry: usual.id } as any,
  };
  const copy = (data: Data, all = records) =>
    copyWeek(data, all, empty, from, to, today);
  const targets = (data: Data, all: Rec[], draft: Draft) =>
    attachments(data, all, draft).map((r) => [
      r.kind,
      (r.body as { entry: string }).entry,
    ]);
  const both = [
    ["plan", usual.id],
    ["study", usual.id],
  ];
  const data = (...items: Item[]): Data => ({
    items: [gym, ...items],
    modes: {},
  });
  // Moved within the week, a block still takes them.
  const within = data({ ...usual, date: shift(to, 6), kind: "custom" });
  assert.deepEqual(targets(within, records, copy(within)), both);
  // Moved to an earlier or later week, it does not, and is not added again.
  for (const date of [shift(to, 7), shift(to, -8), ""]) {
    const now = data({ ...usual, date, kind: "custom" });
    const draft = copy(now);
    assert.deepEqual(draft.added, []);
    assert.deepEqual(targets(now, records, draft), []);
    assert(unchanged(draft, now, records));
  }
  // Interview preparation in the same slot is left alone as well.
  const now = data(usual);
  assert.deepEqual(copy(now, [...records, prep]).added, []);
  assert.deepEqual(
    targets(now, [...records, prep], copy(now, [...records, prep])),
    [],
  );
  const archived = [...records, { ...prep, archived: true }];
  assert.deepEqual(targets(now, archived, copy(now, archived)), both);

  // The same holds when it only becomes true after the copy was made.
  for (const start of [data(), now]) {
    const draft = copy(start);
    assert.deepEqual(targets(start, records, draft), both);
    const saved = (change: Partial<Item>) => data({ ...usual, ...change });
    assert.deepEqual(targets(saved({}), records, draft), both);
    assert.deepEqual(targets(saved({}), [...records, prep], draft), []);
    for (const change of [
      { date: shift(to, 7) },
      { kind: "goal" as const },
      { status: "Done" as const },
    ])
      assert.deepEqual(targets(saved(change), records, draft), []);
    // Back in the week, they return.
    assert.deepEqual(
      targets(saved({ date: shift(to, 2) }), records, draft),
      both,
    );
  }
});

test("a block moved into the source week is copied next to the usual one", () => {
  const usual = find(routine(from, "Normal"), from + "-1");
  // Last week's Gym, done on Thursday of this week instead.
  const moved: Item = {
    ...usual,
    id: shift(from, -7) + "-1",
    date: shift(from, 3),
    kind: "custom",
  };
  const data: Data = { items: [moved, usual], modes: {} };
  const draft = copyWeek(data, [], empty, from, to, today);
  assert.deepEqual(draft.added.map((i) => i.date).sort(), [to, shift(to, 3)]);
  const saved = { ...data, items: resolve(data, draft).items };
  assert.equal(copyWeek(saved, [], empty, from, to, today).added.length, 0);
  assert(!(usual.id in draft.sources));
});

test("moved-in study and revision fit the day they are copied to", () => {
  const next = shift(to, 7);
  const modes = {
    [shift(to, 1)]: "Minimum",
    [shift(to, 2)]: "Recovery",
    [next]: "Recovery",
    [shift(next, 2)]: "Minimum",
  } as const;
  // Moved from the week before into Monday, Tuesday and Wednesday.
  const moved = [0, 1, 2].flatMap((day) =>
    routine(shift(from, day - 7), "Normal")
      .filter((i) => /-[36]$/.test(i.id))
      .map((i): Item => ({
        ...i,
        date: shift(from, day),
        time: i.id.endsWith("-3") ? "19:10" : "20:10",
        kind: "custom",
      })),
  );
  const own = routine(from, "Normal");
  const byHand: Item = {
    ...moved[2],
    id: shift(from, -3) + "-3",
    time: "14:00",
    title: "Study",
    timing: { minutes: 45 },
  };
  const data: Data = { items: [...moved, ...own, byHand], modes };
  const lengths = (items: Item[], week: string) =>
    [0, 1, 2].map((day) =>
      items
        .filter(
          (i) => i.date === shift(week, day) && /^(19|20):10$/.test(i.time),
        )
        .sort((a, b) => a.time.localeCompare(b.time))
        .map((i) => i.title),
    );
  const normal = ["Study · 90 min", "Revision · 15 min"],
    minimum = ["Study · 20 min", "Revision · 5 min"],
    recovery = ["Study · optional", "Revision · optional"];
  const copy = (d: Data, a: string, b: string) =>
    resolve(d, copyWeek(d, [], empty, a, b, today));
  const first = copy(data, from, to);
  assert.deepEqual(lengths(first.added, to), [normal, minimum, recovery]);
  // A copy of the copy starts from the full length again.
  const saved = { ...data, items: first.items };
  const second = copy(saved, to, next);
  assert.deepEqual(lengths(second.added, next), [recovery, normal, minimum]);
  // A length set by hand stays, whatever the day.
  for (const { added } of [first, second]) {
    const kept = added.find((i) => i.time === "14:00")!;
    assert.deepEqual([kept.title, kept.timing], ["Study", { minutes: 45 }]);
  }
  // Every block keeps one ID, and neither copy adds anything twice.
  const all = { ...data, items: second.items };
  assert.equal(new Set(ids(all.items)).size, all.items.length);
  assert.equal(first.added.length, data.items.length);
  assert.equal(second.added.length, data.items.length);
  assert.deepEqual(copy(all, from, to).added, []);
  assert.deepEqual(copy(all, to, next).added, []);
  // Swapping one onto another day refits it too.
  const study = first.added.find(
    (i) => i.date === to && i.time === "19:10",
  )!.id;
  const other = first.added.find(
    (i) => i.date === shift(to, 1) && i.time === "20:10",
  )!.id;
  const swapped = resolve(saved, swap(saved, empty, study, other)).items;
  assert.equal(find(swapped, study).title, "Study · 20 min");
  assert.equal(find(swapped, other).title, "Revision · 15 min");
});
