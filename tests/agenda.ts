import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { schema, write } from "../src/planner.ts";
import {
  trackSchema,
  missingRefs,
  readRecords,
  writeRecords,
} from "../src/track.ts";
import { moves, refsOf, validChanges, type Rec } from "../src/trackTypes.ts";
import {
  appointments,
  planFrom,
  stepProgress,
  stepsFrom,
  youtube,
} from "../web/track.ts";
import {
  sampleChanges,
  sampleGif,
  sampleGym,
  sampleMp4,
  sampleRehab,
  sampleRoutine,
  sampleWebm,
  sampleWebp,
} from "../scripts/sample.ts";
import { inspect, mediaSchema } from "../src/media.ts";
import {
  bandFrames,
  extent,
  frames,
  movements,
  search,
  suggest,
} from "../web/moves.ts";

const date = "2026-12-25";
const entry = {
  id: "gym",
  title: "Gym",
  area: "Health",
  date,
  time: "09:00",
  status: "Pending",
  note: "",
};
async function database() {
  const db = new PGlite();
  await db.exec(
    "CREATE TABLE users(id serial primary key,name text,rev int default 0,data jsonb);CREATE TABLE sessions(owner int,token text,expires timestamptz);INSERT INTO users(name) VALUES('a'),('b')",
  );
  for (let i = 0; i < 2; i++)
    for (const sql of [...schema, ...trackSchema, ...mediaSchema])
      await db.query(sql);
  const rev = async (owner: number) =>
    (await db.query<any>("SELECT rev FROM users WHERE id=$1", [owner])).rows[0]
      .rev;
  const records = async (owner = 1) =>
    (await db.query<{ records: Rec[] }>(readRecords, [owner])).rows[0].records;
  // The same order as the server: check links, then write.
  const track = async (changes: Rec[], owner = 1) => {
    assert(validChanges(changes));
    const refs = JSON.stringify(refsOf(changes));
    if ((await db.query(missingRefs, [refs, owner])).rows.length)
      return "missing";
    const args = [JSON.stringify(changes), owner, await rev(owner)];
    return (await db.query(writeRecords, args)).rows.length;
  };
  const plan = async (items: unknown[], owner = 1) =>
    db.query(write, [
      JSON.stringify({ items, modes: {} }),
      owner,
      await rev(owner),
    ]);
  return { db, records, track, plan };
}
const pick = <K extends Rec["kind"]>(all: Rec[], kind: K) =>
  all.find((r) => r.kind === kind) as Rec<K>;

test("a dated plan and its log survive source edits and a moved block", async () => {
  const { db, records, track, plan } = await database();
  try {
    await plan([entry]);
    assert.equal(await track(sampleRoutine), 1);
    const routine = pick(sampleRoutine, "routine");
    const attached = planFrom(routine, sampleRoutine, entry);
    assert.equal(attached.body.steps.length, 2);
    assert.equal(attached.parent, routine.id);
    assert.equal(await track([attached]), 1);
    const [first, second] = attached.body.steps;
    const log = (
      key: string,
      state: "Done" | "Partial",
      actual: string,
    ): Rec => ({
      kind: "progress",
      id: attached.id + "-" + key,
      parent: attached.id,
      archived: false,
      body: { step: key, state, actual, note: "", day: date },
    });
    assert.equal(stepProgress(await records()).get("gym"), "0 of 2 steps");
    await track([log(first.key, "Done", "")]);
    assert.equal(stepProgress(await records()).get("gym"), "1 of 2 steps");
    await track([log(second.key, "Partial", "2 of 3 sets")]);
    assert.equal(
      stepProgress(await records()).get("gym"),
      "1 of 2 steps, 1 partly done",
    );
    const saved = await records();
    // Edit the routine and the library item behind the first step, then move.
    const item = saved.find((r) => r.id === first.item) as Rec<"library">;
    await track([
      { ...item, body: { ...item.body, instructions: "Changed" } },
      { ...routine, body: { ...routine.body, steps: [routine.body.steps[1]] } },
    ]);
    await plan([{ ...entry, date: "2026-12-27", time: "11:00" }]);
    const after = await records();
    assert.deepEqual(pick(after, "plan"), attached);
    assert.deepEqual(
      after.filter((r) => r.kind === "progress"),
      saved.filter((r) => r.kind === "progress"),
    );
    assert.notEqual(attached.body.steps[0].instructions, "Changed");
    assert.equal(stepProgress(after).get("gym"), "1 of 2 steps, 1 partly done");
    // A block has one plan in use. Replacing it keeps the earlier one.
    const next = planFrom(pick(after, "routine"), after, entry);
    await assert.rejects(track([next]));
    assert.equal(await track([{ ...attached, archived: true }]), 1);
    assert.equal(await track([next]), 1);
    assert.equal(stepProgress(await records()).get("gym"), "0 of 1 step");
    assert.equal((await records()).filter((r) => r.kind === "plan").length, 2);
  } finally {
    await db.close();
  }
});

test("links to another account's blocks, routines and records are rejected", async () => {
  const { db, records, track, plan } = await database();
  try {
    await plan([entry]);
    await track([...sampleRoutine, ...sampleChanges(date)]);
    const routine = pick(sampleRoutine, "routine");
    const attached = planFrom(routine, sampleRoutine, entry);
    const link = (kind: "study" | "prep", parent: string): Rec => ({
      kind,
      id: kind,
      parent,
      archived: false,
      body: { entry: "gym" },
    });
    // The second account has no block, routine, topic or round of its own.
    assert.equal(await track([attached], 2), "missing");
    assert.equal(await track([link("study", "idempotency")], 2), "missing");
    assert.equal(await track([routine], 2), "missing");
    await plan([entry], 2);
    await assert.rejects(track([link("study", "idempotency")], 2));
    await assert.rejects(track([link("prep", "northstar-design")], 2));
    assert.deepEqual(await records(2), []);
    // The owner can link both, once each.
    const own = [
      link("study", "idempotency"),
      link("prep", "northstar-design"),
    ];
    assert.equal(await track(own), 1);
    await assert.rejects(track([{ ...own[0], id: "again" }]));
    assert.equal(
      await track([{ ...attached, body: { ...attached.body, entry: "none" } }]),
      "missing",
    );
  } finally {
    await db.close();
  }
});

test("agenda records are validated and interviews appear on their local day", () => {
  const routine = pick(sampleRoutine, "routine");
  const plan = planFrom(routine, sampleRoutine, entry);
  const progress = {
    kind: "progress",
    id: plan.id + "-1",
    parent: plan.id,
    archived: false,
    body: { step: "1", state: "Done", actual: "", note: "", day: date },
  };
  assert(validChanges([routine, plan, progress]));
  const steps = plan.body.steps;
  for (const bad of [
    { ...routine, body: { ...routine.body, steps: [] } },
    { ...routine, body: { ...routine.body, area: "Elsewhere" } },
    { ...plan, parent: null },
    { ...plan, body: { ...plan.body, entry: "" } },
    { ...plan, body: { ...plan.body, steps: [steps[0], steps[0]] } },
    {
      ...plan,
      body: { ...plan.body, steps: [{ ...steps[0], link: "javascript:x" }] },
    },
    { ...progress, id: "other" },
    { ...progress, body: { ...progress.body, state: "Maybe" } },
  ])
    assert(!validChanges([bad]), JSON.stringify(bad));

  const all = sampleChanges(date);
  const [shown, ...rest] = appointments(all);
  assert.equal(rest.length, 0);
  assert.equal(shown.item.date, "2026-12-26");
  assert.equal(shown.item.time, "14:30");
  assert.match(shown.item.title, /System design · Northstar/);
  // 21:00 in New York is already the next day in India.
  const moved = all.map((r) =>
    r.id === "northstar-design"
      ? ({
          ...r,
          body: { ...r.body, zone: "America/New_York", time: "21:00" },
        } as Rec)
      : r,
  );
  assert.equal(appointments(moved)[0].item.date, "2026-12-27");
  // Archived applications drop out. A linked preparation block does not
  // replace the interview, whose time can change on its own.
  const archived = all.map((r) =>
    r.id === "northstar-referral" ? { ...r, archived: true } : r,
  );
  assert.equal(appointments(archived).length, 0);
  const linked: Rec = {
    kind: "prep",
    id: "p",
    parent: "northstar-design",
    archived: false,
    body: { entry: "gym" },
  };
  assert.deepEqual(appointments([...all, linked]), appointments(all));
  assert.equal(appointments([...moved, linked])[0].item.date, "2026-12-27");
});

test("interviews saved with a skipped or unconfirmed clock time stay visible", () => {
  const all = sampleChanges(date);
  const at = (day: string, time: string) =>
    all.map((r) =>
      r.id === "northstar-design"
        ? ({
            ...r,
            body: { ...r.body, day, time, zone: "America/New_York" },
          } as Rec)
        : r,
    );
  for (const old of [
    at("2026-03-08", "02:30"), // Clocks go forward over it.
    at("2026-11-01", "01:30"), // It happens twice and neither was chosen.
  ]) {
    assert(!validChanges(old.filter((r) => r.kind === "round")));
    const [{ item }] = appointments(old);
    const { body } = old.find(
      (r) => r.id === "northstar-design",
    ) as Rec<"round">;
    assert.equal(item.date, body.day);
    assert.equal(item.time, "");
    assert.match(item.title, /^Check time: System design · Northstar/);
  }
});

test("editing a routine keeps the library item behind each step", () => {
  const item = (id: string, title: string, archived = false): Rec => ({
    kind: "library",
    id,
    parent: null,
    archived,
    body: { title, instructions: id, link: "", amount: "", minutes: null },
  });
  const records = [
    item("a", "Row"),
    item("b", "Row"),
    item("old", "Stretch", true),
    item("new", "Stretch"),
  ];
  const step = (title: string, source?: { id: string; title: string }) => ({
    title,
    source,
    amount: "",
    minutes: null,
  });
  const ids = (...rows: ReturnType<typeof step>[]) => {
    const { steps, items } = stepsFrom(rows, records);
    return [steps.map((s) => s.item), items.map((r) => r.body.title)];
  };
  // Two items share a name, and one step uses an archived item.
  assert.deepEqual(
    ids(
      step("Row", { id: "b", title: "Row" }),
      step("Stretch", { id: "old", title: "Stretch" }),
      step("Row"),
    ),
    [["b", "old", "a"], []],
  );
  // The item was renamed elsewhere while the form was open.
  assert.deepEqual(ids(step("Rowing", { id: "a", title: "Rowing" })), [
    ["a"],
    [],
  ]);
  // Typing another name picks or adds that item, once.
  const { steps, items } = stepsFrom(
    [step("stretch ", { id: "b", title: "Row" }), step("Plank"), step("plank")],
    records,
  );
  assert.equal(steps[0].item, "new");
  assert.equal(items.length, 1);
  assert.equal(steps[1].item, items[0].id);
  assert.equal(steps[2].item, items[0].id);
});

test("a confirmed demonstration follows the exercise, and dated plans keep theirs", () => {
  for (const records of [sampleGym, sampleRehab]) {
    assert(validChanges(records));
    const routine = pick(records, "routine");
    const shown = (all: Rec[]) =>
      planFrom(routine, all, entry).body.steps.map((s) => s.demo);
    const plan = planFrom(routine, records, entry);
    assert(validChanges([plan]));
    const before = plan.body.steps.map((s) => s.demo);
    // Several exercises, each with its own movement, and one plain step.
    const drawn = before.filter(Boolean);
    assert(drawn.length >= 6);
    assert.equal(new Set(drawn).size, drawn.length);
    assert.equal(before.length - drawn.length, 1);
    const edit = (body: object) =>
      records.map((r) =>
        r.kind === "library"
          ? ({ ...r, body: { ...r.body, ...body } } as Rec)
          : r,
      );
    // A new name, even one that means another movement, changes nothing.
    assert.deepEqual(shown(edit({ title: "Bench press" })), before);
    // A new choice reaches later plans. It cannot reach the one already saved,
    // which holds its own reference.
    assert(
      shown(edit({ demo: "move:dip", category: "Gym" })).every(
        (d) => d === "move:dip",
      ),
    );
    assert.deepEqual(
      shown(edit({ demo: "" })),
      before.map(() => ""),
    );
    assert.deepEqual(
      shown(edit({ category: "" })),
      before.map(() => ""),
    );
  }
});

test("a matching name is only a suggestion until someone confirms it", () => {
  // Names and aliases, for both kinds of exercise.
  for (const [name, move] of [
    ["Goblet squat", "squat"],
    ["RDL", "deadlift"],
    ["Bulgarian split squats", "lunge"],
    ["Chin-ups", "pullUp"],
    ["Clams", "clamshell"],
    ["Banded side-lying leg raise", "sideLyingLegRaise"],
    ["Hip abduction", "sideLegRaise"],
    ["Resistance band seated row", "row"],
    ["Sit-to-stand", "sitToStand"],
    ["Wall push-ups", "wallPushUp"],
    ["Hanging leg raise", "hangingLegRaise"],
    ["Monster walk", "sideStep"],
    ["One leg stand", "balance"],
  ])
    assert.equal(suggest(name)[0], move, name);
  // Close names that mean something else are left for the person to choose.
  for (const name of [
    "Flamingo drill",
    "Towel scrunch",
    "Warm up",
    "Rest",
    "",
    "Knee flexion",
    "Hip internal rotation",
    "Wall slides",
    "Single-leg deadlift",
    "Side lunge",
    "Supine march",
    "Ankle eversion",
  ])
    assert.deepEqual(suggest(name), [], name);
  assert.equal(search("").length, moves.length);
  assert.deepEqual(search("rdl"), ["deadlift"]);
  assert(search("rehab").includes("birdDog"));
  assert.deepEqual(search("zumba"), []);

  const item = pick(sampleGym, "library");
  const { demo: _, category: __, ...body } = item.body;
  const old = { ...item, body: { ...body, title: "Seated row" } };
  const routine = {
    ...pick(sampleGym, "routine"),
    body: {
      ...pick(sampleGym, "routine").body,
      steps: [{ item: item.id, amount: "", minutes: null }],
    },
  };
  // Saved before exercises had one, or left unconfirmed: no animation.
  assert(validChanges([old]));
  assert.equal(planFrom(routine, [old], entry).body.steps[0].demo, "");
  const row = { amount: "", minutes: null, category: "Gym" as const };
  const { items } = stepsFrom(
    [
      { ...row, title: "Bench press" },
      { ...row, title: "Flamingo drill", demo: "move:balance" },
      { ...row, title: "Seated row", demo: "" },
    ],
    [old],
  );
  assert(validChanges(items));
  assert.deepEqual(
    items.map((r) => r.body.demo),
    [undefined, "move:balance", ""],
  );
  assert.equal(items[2].id, item.id);
  for (const demo of ["move:moonwalk", "file:../x", "https://x.example/a.gif"])
    assert(!validChanges([{ ...item, body: { ...body, demo } }]), demo);
});

test("uploads are judged by their content, movement and length", () => {
  const error = (bytes: Buffer) => {
    const result = inspect(bytes);
    return "error" in result ? result.error : result.type;
  };
  assert.equal(error(sampleGif()), "image/gif");
  assert.equal(error(sampleWebp(3, 2)), "image/webp");
  assert.equal(error(sampleMp4(15)), "video/mp4");
  assert.equal(error(sampleWebm(4)), "video/webm");
  for (const long of [
    sampleGif(4, 16),
    sampleWebp(2, 16),
    sampleMp4(16),
    sampleWebm(16),
  ])
    assert.match(error(long), /15 seconds/);
  assert.match(error(sampleGif(1)), /no movement/);
  assert.match(error(sampleWebp(1, 1)), /no movement/);
  assert.match(error(sampleMp4(0)), /how long/);
  for (const other of [
    Buffer.from("<svg onload='alert(1)'/>"),
    Buffer.from("<script>GIF89a</script>"),
    sampleMp4(2, "qt  "),
    Buffer.alloc(0),
  ])
    assert.match(error(other), /Choose a GIF/);
  // Cut short at any point, or made of noise, it is refused without hanging.
  for (const whole of [
    sampleGif(),
    sampleMp4(2),
    sampleWebm(2),
    sampleWebp(2, 1),
  ])
    for (let length = 0; length < whole.length; length++)
      assert.notEqual(
        /^(image|video)/.test(error(whole.subarray(0, length))),
        true,
        `${length} of ${whole.length}`,
      );
  assert.match(error(sampleWebm(2, "matroska")), /damaged/);
  const noise = Buffer.concat([
    sampleGif().subarray(0, 13),
    Buffer.alloc(5000, 0x21),
  ]);
  assert.match(error(noise), /damaged/);
});

test("every movement is a distinct, complete figure above the floor", () => {
  const seen = new Set<string>();
  for (const move of moves) {
    const { hip, turns } = frames(movements[move]);
    seen.add(JSON.stringify([hip, turns]));
    const angles = [...hip.flat(), ...Object.values(turns).flat()];
    assert(angles.every(Number.isFinite), move);
    const box = extent(movements[move]);
    assert(box.width > 4 && box.width < 31, move);
    // A band or cable ends at the hand throughout.
    assert(!movements[move].band || bandFrames(movements[move]).length === 9);
    // Nothing sinks into the floor.
    assert(box.height > 6 && box.y + box.height < 24.7, move);
    // Moves or, for a hold, breathes, and never spins a joint right round.
    const travel = Object.values(turns).map((t) => Math.abs(t![2] - t![0]));
    assert(Math.max(...travel) > 0.5, move);
    assert(Math.max(...travel) < 200, move);
    // Its own name finds it.
    const names = movements[move].label.split(" or ");
    assert(
      names.some((name) => suggest(name).includes(move)),
      move,
    );
  }
  assert.equal(seen.size, moves.length);
});

test("a tapped demonstration searches YouTube for that exercise only", () => {
  const find = (title: string) => {
    const url = new URL(youtube(title));
    assert.equal(url.origin + url.pathname, "https://www.youtube.com/results");
    assert.deepEqual([...url.searchParams.keys()], ["search_query"]);
    return url.searchParams.get("search_query");
  };
  assert.equal(find("Seated row"), "Seated row exercise");
  assert.equal(find(" Neck exercises "), "Neck exercises");
  assert.equal(find("Clean & jerk #2?"), "Clean & jerk #2? exercise");
});
