import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import {
  sampleChanges,
  sampleGif,
  sampleJobs,
  sampleMp4,
} from "../../scripts/sample.ts";
import { defaults, routine } from "../../web/features/planner/schedule.ts";
import { startServer } from "../helpers/server.ts";

const today = "2026-12-25";
const sample = routine(today, "Normal")[0];
async function start(t: TestContext) {
  const server = await startServer();
  t.after(server.stop);
  return server;
}

test("entries are checked, saved once for a revision and private", async (t) => {
  const { call, join } = await start(t);
  const [a, b] = [await join("ann"), await join("ben")];
  const payload = { rev: 0, data: { items: [], modes: {} } };
  const slot = defaults("Work")[0];
  for (const patch of [
    { items: [{ ...sample, status: "Lost" }] },
    { items: [{ ...sample, time: "25:00" }] },
    { items: [{ ...sample, date: "2026-02-30" }] },
    { items: [sample, sample] },
    { modes: { "2026-12-25": "Extreme" } },
    { templates: { Work: [slot, slot] } },
    { templates: { Work: [{ ...slot, minutes: -1 }] } },
  ]) {
    assert.equal(
      (await call("save", { rev: 0, data: { ...payload.data, ...patch } }, a))
        .status,
      400,
    );
  }
  assert.equal((await call("save", payload, a)).status, 200);
  assert.equal((await call("save", payload, a)).status, 409);
  assert.equal(
    (await (await call("read", { from: "2026-01-01" }, b)).json()).data,
    null,
  );
  assert.equal((await call("read")).status, 401);
});

test("records are checked, saved once for a revision and owned", async (t) => {
  const { call, read, join } = await start(t);
  const [a, b] = [await join("ann"), await join("ben")];
  const changes = sampleChanges(today);
  assert.equal((await call("track", { rev: 0, changes })).status, 401);
  for (const bad of [
    { rev: 0, changes: [] },
    { rev: "0", changes },
    { rev: 0, changes: [{ ...changes[0], owner: 2 }, { kind: "posting" }] },
  ])
    assert.equal((await call("track", bad, a)).status, 400);
  assert.equal((await call("track", { rev: 0, changes }, a)).status, 200);
  assert.equal((await call("track", { rev: 0, changes }, a)).status, 409);
  // A link to a block the account does not own is refused.
  const link = {
    kind: "study",
    id: "link",
    parent: "idempotency",
    archived: false,
    body: { entry: "not-mine" },
  };
  assert.equal(
    (await call("track", { rev: 1, changes: [link] }, a)).status,
    400,
  );
  assert.deepEqual((await read(a)).records, changes);
  assert.deepEqual((await read(b)).records, []);
});

test("jobs import once, also when entered by hand", async (t) => {
  const { call, read, join } = await start(t);
  const b = await join("ben");
  const { jobs } = sampleJobs;
  const imported = await (await call("import", { rev: 0, jobs }, b)).json();
  assert.equal(imported.added.length, jobs.length);
  const again = await (await call("import", { rev: 1, jobs }, b)).json();
  assert.deepEqual(again, { rev: 2, added: [] });
  // The same job entered by hand is refused without losing the first one.
  const copy = { ...imported.added[0], id: "by-hand" };
  assert.equal(
    (await call("track", { rev: 2, changes: [copy] }, b)).status,
    422,
  );
  const orphan = {
    ...sampleChanges(today).find((c) => c.kind === "round")!,
    id: "x",
  };
  assert.equal(
    (await call("track", { rev: 2, changes: [orphan] }, b)).status,
    400,
  );
  assert.deepEqual((await read(b)).records, imported.added);
  assert.equal((await read(b)).rev, 2);
});

test("uploads are checked, private and answered in parts", async (t) => {
  const { origin, call, read, join, upload } = await start(t);
  const [a, b] = [await join("ann"), await join("ben")];
  const gif = sampleGif(40, 4);
  assert.equal((await upload(gif)).status, 401);
  assert.equal(
    (await upload(gif, a, "x.gif", { origin: "https://x.example" })).status,
    403,
  );
  assert.equal(
    (await upload(gif, a, "x.gif", { "Content-Type": "image/gif" })).status,
    403,
  );
  const large = await upload(Buffer.alloc(5242881), a);
  assert.equal(large.status, 413);
  assert.match((await large.json()).error, /5 MB/);
  for (const bad of [Buffer.from("<svg/>"), sampleGif(1), sampleMp4(16)]) {
    const refused = await upload(bad, a);
    assert.equal(refused.status, 400);
    assert((await refused.json()).error);
  }
  const saved = await (await upload(gif, a, "<b>drill.gif")).json();
  assert.deepEqual([saved.name, saved.type], ["<b>drill.gif", "image/gif"]);
  // The same file is kept once per account.
  assert.equal((await (await upload(gif, a)).json()).id, saved.id);
  assert.deepEqual((await read(a)).media, [saved]);
  assert.deepEqual((await read(b)).media, []);
  const media = (cookie: string, headers = {}) =>
    fetch(origin + "/media/" + saved.id, { headers: { cookie, ...headers } });
  const got = await media(a);
  assert.equal(got.headers.get("content-type"), "image/gif");
  assert.equal(got.headers.get("x-content-type-options"), "nosniff");
  assert.match(got.headers.get("cache-control")!, /private/);
  assert(gif.equals(Buffer.from(await got.arrayBuffer())));
  for (const [range, from, to] of [
    ["bytes=0-1", 0, 1],
    ["bytes=10-", 10, gif.length - 1],
    ["bytes=-5", gif.length - 5, gif.length - 1],
  ] as const) {
    const part = await media(a, { range });
    assert.equal(part.status, 206);
    assert.equal(
      part.headers.get("content-range"),
      `bytes ${from}-${to}/${gif.length}`,
    );
    assert(
      gif.subarray(from, to + 1).equals(Buffer.from(await part.arrayBuffer())),
    );
  }
  assert.equal((await media(a, { range: "bytes=99999-" })).status, 416);
  const etag = got.headers.get("etag")!;
  assert.equal((await media(a, { "if-none-match": etag })).status, 304);
  assert.equal((await media(b, { "if-none-match": etag })).status, 404);
  assert.equal((await media(b)).status, 404);
  assert.equal((await media("")).status, 404);
  const using = {
    kind: "library",
    id: "drill",
    parent: null,
    archived: false,
    body: {
      title: "Drill",
      instructions: "",
      link: "",
      amount: "",
      minutes: null,
      category: "Rehab",
      demo: "file:" + saved.id,
    },
  };
  assert.equal(
    (await call("track", { rev: 0, changes: [using] }, b)).status,
    400,
  );
  const own = await (await upload(gif, b)).json();
  assert.notEqual(own.id, saved.id);
  using.body.demo = "file:" + own.id;
  assert.equal(
    (await call("track", { rev: 0, changes: [using] }, b)).status,
    200,
  );
});

test("blocks and what goes in them are saved together or not at all", async (t) => {
  const { call, read, join } = await start(t);
  const b = await join("ben");
  const drill = {
    kind: "library",
    id: "drill",
    parent: null,
    archived: false,
    body: {
      title: "Drill",
      instructions: "",
      link: "",
      amount: "",
      minutes: null,
    },
  };
  assert.equal(
    (await call("track", { rev: 0, changes: [drill] }, b)).status,
    200,
  );
  const together = async (entry: string, cookie: string) => {
    const { rev } = await read(cookie);
    const items = [{ ...sample, id: "own-block" }];
    const steps = [{ ...planned, item: "drill" }];
    const changes = [
      {
        kind: "routine",
        id: "drills",
        parent: null,
        archived: false,
        body: {
          title: "Drills",
          area: "Health",
          objective: "",
          steps: [{ item: "drill", amount: "", minutes: null }],
        },
      },
      {
        kind: "plan",
        id: "drills-plan",
        parent: "drills",
        archived: false,
        body: {
          entry,
          day: sample.date,
          title: "Drills",
          objective: "",
          steps,
        },
      },
    ];
    const r = await call(
      "save",
      { rev, data: { items, modes: {} }, changes },
      cookie,
    );
    return r.status;
  };
  const planned = {
    key: "1",
    title: "Drill",
    amount: "",
    minutes: null,
    instructions: "",
    link: "",
    demo: "",
  };
  assert.equal(await together("someone-elses", b), 400);
  assert(!(await read(b)).data?.items.length);
  assert.equal(await together("own-block", b), 200);
  assert.equal((await read(b)).records.at(-1)?.id, "drills-plan");
});
