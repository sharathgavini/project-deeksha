// Devices and people who act at the same moment. PGlite runs one statement
// after another, so TEST_DATABASE_URL=postgres://... runs the same checks on
// PostgreSQL, where statements really overlap.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import type { Api } from "../../src/contracts/api.ts";
import type { Page } from "../../src/contracts/history.ts";
import type { Home } from "../../src/contracts/household.ts";
import type { Item, Slot } from "../../src/contracts/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { dish, oats, week } from "../fixtures/household.ts";
import { block } from "../fixtures/plan.ts";
import { randomOf } from "../fixtures/years.ts";
import { fill, postgresUrl, savedBy } from "../helpers/database.ts";
import { password, startServer } from "../helpers/server.ts";

const day = "2026-03-18";
const from = "2026-01-05";
const many = (count: number) => Array.from({ length: count }, (_, n) => n);

async function open(t: TestContext) {
  const server = await startServer();
  t.after(server.stop);
  const rows = async <Row>(sql: string, args: unknown[] = []) =>
    (await server.db.query<Row>(sql, args)).rows;
  const device = (cookie: string) => {
    const post = async <P extends keyof Api>(path: P, body: object) => {
      const answer = await server.call(path, body, cookie);
      return {
        status: answer.status,
        body: (await answer.json()) as Api[P]["response"],
      };
    };
    const ok = async <P extends keyof Api>(path: P, body: object) => {
      const answer = await post(path, body);
      assert.equal(answer.status, 200, path);
      return answer.body;
    };
    return {
      cookie,
      post,
      ok,
      read: () => server.read(cookie),
      home: async () => (await ok("home", { from })).home ?? null,
      act: (action: "start" | "invite" | "join" | "leave", code?: string) =>
        post("home", { action, code, from }),
    };
  };
  const person = async (name: string) => {
    const phone = device(await server.join(name));
    const { id } = await phone.ok("read", { from });
    return {
      ...phone,
      id,
      // The same person on another device, with a session of its own.
      another: async () => {
        const answer = await server.call("login", { name, password });
        assert.equal(answer.status, 200);
        return device(answer.headers.get("set-cookie")!.split(";")[0]);
      },
    };
  };
  type Person = Awaited<ReturnType<typeof person>>;
  const together = async (mine: Person, theirs: Person): Promise<Home> => {
    await mine.act("start");
    const { code } = (await mine.act("invite")).body;
    assert.equal((await theirs.act("join", code)).status, 200);
    return (await mine.home())!;
  };
  // Starts requests that all wait for one household, then lets them go. The
  // order of PostgreSQL then no longer depends on luck. PGlite has no overlap.
  const held = async <T>(household: number, start: (() => Promise<T>)[]) => {
    if (!postgresUrl) return Promise.all(start.map((go) => go()));
    await rows("BEGIN");
    await rows("SELECT 1 FROM households WHERE id=$1 FOR UPDATE", [household]);
    const running: Promise<T>[] = [];
    let answered = 0;
    for (const go of start) {
      running.push(go().finally(() => answered++));
      for (let settled = 0; settled < running.length;) {
        // Inside a transaction these figures otherwise stand still.
        await rows("SELECT pg_stat_clear_snapshot()");
        const [{ waiting }] = await rows<{ waiting: number }>(
          "SELECT count(*)::int AS waiting FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'",
        );
        settled = answered + waiting;
      }
    }
    await rows("COMMIT");
    return Promise.all(running);
  };
  return { server, rows, person, together, held };
}
type Opened = Awaited<ReturnType<typeof open>>;
type Device = Pick<Awaited<ReturnType<Opened["person"]>>, "ok" | "post">;

const water = (id: string, note: string): Rec<"drink"> => ({
  kind: "drink",
  id,
  parent: null,
  archived: false,
  body: {
    ...{ day, time: "09:00", title: "Water", ml: 250, note },
    ...{ sodium: null, potassium: null, magnesium: null },
  },
});
const slot = (title: string): Slot => ({
  ...{ key: "one", title, area: "Life" },
  ...{ time: "08:00", minutes: 10, enabled: true },
});
const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1);
const sortedNotes = (note: string) => note.split(" ").filter(Boolean).sort();

test("of saves with the same revision one lands whole and the others leave nothing", async (t) => {
  const { server, person, rows } = await open(t);
  const ann = await person("ann");
  const laptop = await ann.another();
  const random = randomOf(1);
  const items = new Map<string, Item>();
  const records = new Map<string, Rec>();
  let template: Slot[] | undefined;
  let mode: "Normal" | "Minimum" | "Recovery" | undefined;
  let jobs = 0;
  let rev = 0;
  for (const round of many(40)) {
    const attempts = many(random.whole(2, 4)).map((n) => {
      const mark = `${round}-${n}`;
      const mine = [
        block("shared", mark, day, "07:00"),
        block("own-" + mark, mark, day, "08:00"),
      ];
      const logs = [water("shared", mark), water("own-" + mark, mark)];
      const how = random.pick(["save", "both", "track", "import"] as const);
      const modeNow = random.pick(["Normal", "Minimum", "Recovery"] as const);
      const data = {
        items: mine,
        modes: { [day]: modeNow },
        templates: { Work: [slot(mark)] },
      };
      const keepItems = () => {
        for (const item of mine) items.set(item.id, item);
        template = [slot(mark)];
        mode = modeNow;
      };
      const keepLogs = () => logs.forEach((log) => records.set(log.id, log));
      const job = {
        ...{ role: "Engineer " + mark, company: "Test", city: "", work: "" },
        ...{ pay: "", source: "", provider: "test", externalId: mark },
        ...{ url: "", canonical: "", description: "", gaps: "", notes: "" },
      };
      return {
        save: { path: "save" as const, body: { data }, keep: keepItems },
        both: {
          path: "save" as const,
          body: { data, changes: logs },
          keep: () => (keepItems(), keepLogs()),
        },
        track: {
          path: "track" as const,
          body: { changes: logs },
          keep: keepLogs,
        },
        import: {
          path: "import" as const,
          body: { jobs: [job] },
          keep: () => jobs++,
        },
      }[how];
    });
    const answers = await Promise.all(
      attempts.map(({ path, body }, n) =>
        (n % 2 ? laptop : ann).post(path, { rev, ...body }),
      ),
    );
    const won = answers.findIndex((answer) => answer.status === 200);
    assert.deepEqual(
      answers.map((answer) => answer.status),
      answers.map((_, n) => (n === won ? 200 : 409)),
      "round " + round,
    );
    assert.equal(answers[won].body.rev, ++rev);
    attempts[won].keep();
  }
  // Everything that won is there and nothing else, in the rows themselves.
  const saved = await savedBy(server.db, ann.id);
  assert.deepEqual(saved.items.toSorted(byId), [...items.values()].sort(byId));
  assert.deepEqual(
    saved.records.filter((r) => r.kind === "drink").toSorted(byId),
    [...records.values()].sort(byId),
  );
  assert.equal(saved.records.length, records.size + jobs);
  assert(jobs > 0 && items.size > 1 && records.size > 1);
  assert.deepEqual(saved.templates, template && { Work: template });
  assert.deepEqual(saved.modes, mode && { [day]: mode });
  assert.deepEqual(await rows("SELECT rev FROM users"), [{ rev }]);
});

test("removing, restoring, editing and logging on two devices lose no step", async (t) => {
  const { person } = await open(t);
  const ann = await person("ann");
  const devices = [ann, await ann.another(), await ann.another()];
  const start = many(3).map((n) => block("b" + n, "Block " + n, day, "07:00"));
  await ann.ok("save", { rev: 0, data: { items: start, modes: {} } });
  const applied: { rev: number; id: string; removed: boolean }[] = [];
  const logged: string[] = [];
  let conflicts = 0;
  await Promise.all(
    devices.map(async (device, d) => {
      const random = randomOf(10 + d);
      for (const step of many(15)) {
        const id = "b" + random.whole(0, 2);
        const how = random.pick(["remove", "restore", "edit", "log"] as const);
        const mark = `${d}-${step}`;
        // As the app does it: read, build on what is there, and after a
        // refusal read again.
        for (;;) {
          const { rev, data } = await device.ok("read", { from });
          const { removed, ...rest } = data!.items.find((i) => i.id === id)!;
          const next: Item = { ...rest, note: rest.note + " " + mark };
          if (how === "remove") next.removed = day;
          else if (how !== "restore" && removed) next.removed = removed;
          const changes = [water("log-" + mark, id)];
          const answer = await device.post("save", {
            rev,
            data: { items: [next], modes: {} },
            ...(how === "log" && { changes }),
          });
          if (answer.status === 200) {
            applied.push({ rev: answer.body.rev, id, removed: !!next.removed });
            if (how === "log") logged.push("log-" + mark);
            break;
          }
          assert.equal(answer.status, 409);
          conflicts++;
        }
      }
    }),
  );
  assert(conflicts > 0, "the devices never met");
  applied.sort((a, b) => a.rev - b.rev);
  assert.deepEqual(
    applied.map((a) => a.rev),
    applied.map((_, n) => n + 2),
  );
  const { data, records, rev } = await ann.read();
  assert.equal(rev, 1 + 45);
  assert.equal(data!.items.length, 3);
  for (const item of data!.items) {
    const own = applied.filter((a) => a.id === item.id);
    assert.equal(sortedNotes(item.note).length, own.length, item.id);
    assert.equal(!!item.removed, own.at(-1)?.removed ?? false, item.id);
  }
  assert.equal(
    new Set(data!.items.flatMap((i) => sortedNotes(i.note))).size,
    45,
  );
  assert.deepEqual(records.map((r) => r.id).sort(), logged.sort());
});

test("two people plan and shop at once: ticks never block a plan, and the last tap counts", async (t) => {
  const { person, together, rows } = await open(t);
  const [ann, ben] = [await person("ann"), await person("ben")];
  const home = await together(ann, ben);
  await ann.ok("share", {
    home: home.id,
    rev: home.rev,
    changes: [dish("dinner", week, [oats])],
  });
  const lines = ["g|oats", "ml|milk", "piece|egg"];
  // The counter of the household tells in which order taps landed.
  const taps: { ticks: number; id: string; quantity: number }[] = [];
  const late: number[] = [];
  let shares = 1;
  const shop = async (who: Device, client: string, seed: number) => {
    const random = randomOf(seed);
    let n = 0;
    for (const _ of many(12)) {
      // Up to four taps in a row, which arrive in any order.
      const burst = many(random.whole(1, 4)).map(() => ({
        ...{ n: ++n, id: week + "|" + random.pick(lines) },
        quantity: seed * 1000 + n,
      }));
      if (random.chance(0.5)) burst.reverse();
      await Promise.all(
        burst.map(async ({ n, id, quantity }) => {
          const body = { week, done: n % 2 > 0, quantity, unknown: 0 };
          const { ticks } = await who.ok("tick", {
            ...{ home: home.id, id, body, client, n },
          });
          if (ticks === null) late.push(quantity);
          else taps.push({ ticks, id, quantity });
        }),
      );
    }
    return n;
  };
  const plan = async (who: Device, mark: string) => {
    for (const step of many(10))
      for (;;) {
        const now = (await who.ok("home", { from })).home!;
        const dinner = now.shared.find((s) => s.id === "dinner")!;
        assert(dinner.kind === "dish");
        const { author: _, ...sent } = dinner;
        const note = `${dinner.body.note} ${mark}${step}`;
        const answer = await who.post("share", {
          ...{ home: now.id, rev: now.rev },
          changes: [
            { ...sent, body: { ...sent.body, note } },
            dish(mark + step, week, [oats]),
          ],
        });
        if (answer.status === 200) {
          shares++;
          break;
        }
        assert.equal(answer.status, 409);
      }
  };
  const [phone, tablet] = await Promise.all([
    shop(ann, "phone", 1),
    shop(ben, "tablet", 2),
    plan(ann, "a"),
    plan(ben, "b"),
  ]);
  const now = (await ann.home())!;
  assert.deepEqual(await ben.home(), { ...now, me: ben.id });
  // No change of the plan was refused because of a tick, and none was lost.
  assert.equal(now.rev, home.rev + shares);
  assert.equal(shares, 21);
  const dinner = now.shared.find((s) => s.id === "dinner")!;
  assert(dinner.kind === "dish");
  assert.equal(new Set(sortedNotes(dinner.body.note)).size, 20);
  assert.equal(now.shared.filter((s) => s.kind === "dish").length, 21);
  // Every tap landed once or came after a later one of the same page.
  assert.equal(taps.length + late.length, phone + tablet);
  assert(late.length > 0, "no tap came late");
  taps.sort((a, b) => a.ticks - b.ticks);
  assert.deepEqual(
    taps.map((tap) => tap.ticks),
    taps.map((_, n) => n + 1),
  );
  assert.equal(now.ticks, taps.length);
  for (const line of lines) {
    const id = week + "|" + line;
    const last = taps.filter((tap) => tap.id === id).at(-1)!;
    const tick = now.shared.find((s) => s.id === id)!;
    assert(tick.kind === "tick");
    assert.equal(tick.body.quantity, last.quantity, id);
    // The taps of one page on a line only ever go forward.
    for (const page of [1, 2]) {
      const own = taps
        .filter((tap) => tap.id === id && tap.quantity > page * 1000)
        .filter((tap) => tap.quantity < (page + 1) * 1000)
        .map((tap) => tap.quantity);
      assert.deepEqual(
        own,
        own.toSorted((a, b) => a - b),
        id,
      );
    }
  }
  assert.equal((await rows("SELECT 1 FROM tick_order")).length, 6);
});

test("a code lets one person in once, and nobody loses a planned meal", async (t) => {
  const { person, rows } = await open(t);
  for (const round of many(5)) {
    const names = ["ann", "ben", "cem"].map((name) => name + round);
    const [ann, ben, cem] = await Promise.all(names.map(person));
    // Started twice at once is started once.
    const starts = await Promise.all([ann.act("start"), ann.act("start")]);
    assert.deepEqual(starts.map((s) => s.status).sort(), [200, 422]);
    for (const who of [ben, cem]) {
      const alone = (await who.act("start")).body.home!;
      await who.ok("share", {
        ...{ home: alone.id, rev: alone.rev },
        changes: [
          dish("of-" + who.id, week, [oats], { portions: { [who.id]: 1 } }),
        ],
      });
    }
    const { code } = (await ann.act("invite")).body;
    const tablet = await ben.another();
    const rivals = [ben, tablet, ...(round % 2 ? [cem] : [])];
    const joins = await Promise.all(
      rivals.map((who) => who.post("home", { action: "join", code, from })),
    );
    assert.deepEqual(
      joins.map((j) => j.status).sort(),
      [200, 404, 404].slice(0, rivals.length),
    );
    const cemIn = joins[2]?.status === 200;
    const [joined, other] = cemIn ? [cem, ben] : [ben, cem];
    const home = (await ann.home())!;
    assert.deepEqual(
      home.members.map((m) => m.id),
      [ann.id, joined.id],
    );
    assert.deepEqual(
      home.shared.map((s) => s.id),
      ["of-" + joined.id],
    );
    assert.equal(home.inviting, false);
    const alone = (await other.home())!;
    assert.notEqual(alone.id, home.id);
    assert.deepEqual(
      [alone.members.length, alone.shared.map((s) => s.id)],
      [1, ["of-" + other.id]],
    );
  }
  // No meal is left in a household without a member.
  const lost = "SELECT 1 FROM shared_records WHERE household NOT IN";
  assert.deepEqual(await rows(lost + " (SELECT household FROM members)"), []);
});

test("leaving while the other one saves ends access and keeps the plan whole", async (t) => {
  const { person, together } = await open(t);
  for (const round of many(6)) {
    const [ann, ben] = await Promise.all([
      person("ann" + round),
      person("ben" + round),
    ]);
    const home = await together(ann, ben);
    const share = (who: typeof ann, id: string, rev = home.rev) =>
      who.post("share", {
        ...{ home: home.id, rev },
        changes: [id, id + "-too"].map((key) =>
          dish(key, week, [oats], { portions: { [who.id]: 1 } }),
        ),
      });
    const [byAnn, left, byBen] = await Promise.all([
      share(ann, "ann"),
      ben.act("leave"),
      share(ben, "ben"),
    ]);
    assert.deepEqual([left.status, left.body.home], [200, null]);
    const statuses = [byAnn.status, byBen.status];
    // Both were built on the same revision, which leaving changes as well.
    assert(statuses.filter((s) => s === 200).length <= 1, statuses.join());
    assert(statuses.every((s) => s === 200 || s === 409));
    assert.equal(await ben.home(), null);
    const now = (await ann.home())!;
    assert.deepEqual(
      now.members.map((m) => m.id),
      [ann.id],
    );
    const expected = ["ann", "ben"]
      .filter((_, n) => statuses[n] === 200)
      .flatMap((id) => [id, id + "-too"]);
    assert.deepEqual(
      now.shared.map((s) => s.id),
      expected,
    );
    assert.equal((await share(ben, "after", now.rev)).status, 409);
    assert.equal((await share(ann, "after", now.rev)).status, 200);
  }
});

test("an export made while two devices save holds one moment", async (t) => {
  const { server, person, together } = await open(t);
  const [ann, ben] = [await person("ann"), await person("ben")];
  const laptop = await ann.another();
  const home = await together(ann, ben);
  // More rows than one step of the export reads, on both sides of the marks.
  const filler = many(900).map((n) =>
    block(
      "filler-" + n,
      "Filler",
      n % 2 ? "2026-01-01" : "2026-12-01",
      "07:00",
    ),
  );
  await fill(server.db, ann.id, { items: filler });
  let exporting = true;
  const write = async () => {
    for (let n = 1; exporting; n++) {
      const page = await laptop.ok("history", { view: "career" });
      assert("rev" in page);
      const { rev } = page;
      const title = "Mark " + n;
      await laptop.ok("save", {
        rev,
        data: {
          items: [
            block("aaa", title, "2025-01-01", "07:00"),
            block("zzz", title, "2027-01-01", "07:00"),
          ],
          modes: {},
          templates: { Work: [slot(title)] },
        },
        changes: [water("mark", title), water("log-" + n, title)],
      });
      // The meal goes after the rest, and so is never ahead of it.
      const { rev: at } = (await ben.home())!;
      await ben.ok("share", {
        ...{ home: home.id, rev: at },
        changes: [dish("mark", week, [oats], { title })],
      });
    }
  };
  const seen: number[] = [];
  const read = async () => {
    try {
      for (const _ of many(12)) {
        const answer = await fetch(server.origin + "/export?account=1", {
          headers: { cookie: ann.cookie },
        });
        assert.equal(answer.status, 200);
        const file = await answer.json();
        const marks = file.items.filter((i: Item) => /^Mark/.test(i.title));
        assert.equal(file.items.length, 900 + marks.length);
        const n = Number(marks[0]?.title.slice(5) ?? 0);
        seen.push(n);
        if (!n) continue;
        const record = file.records.find((r: Rec) => r.id === "mark");
        assert.deepEqual(
          [marks[1].title, file.templates.Work[0].title, record.body.note],
          Array(3).fill("Mark " + n),
        );
        assert.equal(file.records.length, n + 1);
        const meal = file.home.shared[0]?.body.title ?? "Mark 0";
        assert(["Mark " + n, "Mark " + (n - 1)].includes(meal), meal);
      }
    } finally {
      exporting = false;
    }
  };
  await Promise.all([write(), read()]);
  assert(new Set(seen).size > 1, "nothing was saved in between");
});

test("pages read while rows change repeat and miss no row that stayed", async (t) => {
  const { server, person } = await open(t);
  const ann = await person("ann");
  const laptop = await ann.another();
  // Four pages of a search, and more text than one page of the account holds.
  const pad = "study ".repeat(1000);
  const items = many(900).map((n) =>
    block(
      "e" + String(n).padStart(3, "0"),
      "Study " + n,
      `2026-0${1 + (n % 3)}-${String(10 + (n % 17))}`,
      `0${n % 10}:00`,
      { note: pad },
    ),
  );
  await fill(server.db, ann.id, { items });
  // Every ninth one changes: moves to another day, is removed, or both.
  const stays = items.filter((_, n) => n % 9);
  for (const [path, request] of [
    ["history", { view: "entries", text: "study" }],
    ["read", { from: "2026-01-01" }],
  ] as const) {
    const random = randomOf(path.length);
    let reading = true;
    let saves = 0;
    const change = async () => {
      while (reading) {
        const n = 9 * random.whole(0, 99);
        const page = await laptop.ok("history", { view: "career" });
        assert("rev" in page);
        const { rev } = page;
        const moved = { ...items[n], date: random.pick(items).date };
        if (random.chance(0.3)) moved.removed = day;
        const body = { rev, data: { items: [moved], modes: {} } };
        await laptop.ok("save", body);
        saves++;
      }
    };
    const read = async () => {
      const pages: Pick<Page, "items" | "rev">[] = [];
      try {
        for (let after: string | null | undefined; after !== null;) {
          const page = await ann.ok(path, { ...request, after });
          // The same row never comes twice on one page.
          assert("items" in page || "data" in page);
          const found = "items" in page ? page.items : page.data!.items;
          assert.equal(new Set(found.map((i) => i.id)).size, found.length);
          pages.push({ ...page, items: found });
          after = page.next;
        }
      } finally {
        reading = false;
      }
      return pages;
    };
    const [pages] = await Promise.all([read(), change()]);
    assert(pages.length > 3 && saves > 0, `${path} ${pages.length} ${saves}`);
    const revs = pages.map((p) => p.rev);
    assert.deepEqual(
      revs,
      revs.toSorted((a, b) => a - b),
    );
    const known = new Set(stays.map((i) => i.id));
    const came = pages.flatMap((p) => p.items).filter((i) => known.has(i.id));
    const order = (i: Item) => `${i.date} ${i.time} ${i.id}`;
    const expected = stays.toSorted((a, b) => (order(a) < order(b) ? -1 : 1));
    assert.deepEqual(came, path === "read" ? expected : expected.reverse());
  }
});

// PostgreSQL lets these three go wrong. Each fails there until it is fixed, so
// it is marked. PGlite cannot show them.

test("when both leave at once, one stays with the plan", async (t) => {
  const { person, together, held, rows } = await open(t);
  const [ann, ben] = [await person("ann"), await person("ben")];
  const { id } = await together(ann, ben);
  const left = await held(
    id,
    [ann, ben].map((who) => () => who.act("leave")),
  );
  assert.deepEqual(left.map((l) => l.status).sort(), [200, 409]);
  assert.equal((await rows("SELECT 1 FROM members")).length, 1);
});

test("a meal saved on one device while the other joins comes along or is refused", async (t) => {
  const { person, held } = await open(t);
  const [ann, ben] = [await person("ann"), await person("ben")];
  const tablet = await ben.another();
  await ann.act("start");
  const alone = (await ben.act("start")).body.home!;
  const { code } = (await ann.act("invite")).body;
  const [shared, joined] = await held<{ status: number }>(alone.id, [
    () =>
      tablet.post("share", {
        ...{ home: alone.id, rev: alone.rev },
        changes: [dish("soup", week, [oats], { portions: { [ben.id]: 1 } })],
      }),
    () => ben.act("join", code),
  ]);
  // Being refused is fine, as the code can then be tried again.
  if (joined.status !== 200)
    assert.equal((await ben.act("join", code)).status, 200);
  const now = (await ben.home())!.shared.map((s) => s.id);
  assert.deepEqual(now, shared.status === 200 ? ["soup"] : []);
});

test("two people tick lines again that they ticked a day before", async (t) => {
  const { person, together, held, rows } = await open(t);
  const [ann, ben] = [await person("ann"), await person("ben")];
  const { id } = await together(ann, ben);
  // Pages that stayed open keep their name and go on counting.
  const tap = (who: Device, line: string, n: number) =>
    who.post("tick", {
      ...{ home: id, id: week + "|" + line, client: line.slice(-4), n },
      body: { week, done: true, quantity: n, unknown: 0 },
    });
  await tap(ann, "g|oats", 1);
  await tap(ben, "ml|milk", 1);
  await rows("UPDATE tick_order SET at=now()-interval '25 hours'");
  const answers = await held(id, [
    () => tap(ann, "g|oats", 2),
    () => tap(ben, "ml|milk", 2),
  ]);
  assert.deepEqual(
    answers.map((a) => a.status),
    [200, 200],
  );
});
