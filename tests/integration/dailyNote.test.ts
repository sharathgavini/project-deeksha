// The daily note: one digest to read, one short text to write, both only with
// the permission for it.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";
import type { Rec } from "../../src/contracts/records.ts";
import { block } from "../fixtures/plan.ts";
import { lifted, logsOf, planOf } from "../fixtures/replaced.ts";
import { startServer, type Server } from "../helpers/server.ts";

// Wednesday, the day of the test server.
const today = "2026-03-18";
const call = async (
  s: Server,
  bearer: string,
  method: string,
  params: object = {},
) => {
  const answer = await fetch(s.origin + "/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + bearer,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  return { status: answer.status, body: await answer.json() };
};
const callTool = async (s: Server, bearer: string, name: string, args = {}) => {
  const { status, body } = await call(s, bearer, "tools/call", {
    name,
    arguments: args,
  });
  return {
    status,
    value: body.result && JSON.parse(body.result.content[0].text),
  };
};
const grant = async (s: Server, cookie: string, scopes: string[]) =>
  (await (await s.call("access", { action: "grant", scopes }, cookie)).json())
    .secret as string;
const noteOf = async (s: Server, cookie: string) =>
  (
    await (
      await s.call("dailyNote", { from: "2026-03-16", to: today }, cookie)
    ).json()
  ).note;
const rec = (kind: string, id: string, body: object, parent = null) =>
  ({ kind, id, parent, archived: false, body }) as unknown as Rec;

test("the digest has the figures of the records, and nothing that was written", async (t) => {
  const s = await startServer();
  t.after(s.stop);
  const cookie = await s.join("digest");
  const other = await s.join("stranger");
  const ride = (id: string, day: string, km: number) =>
    rec("ride", id, {
      ...{ day, time: "", km, minutes: 60, power: null, entry: "" },
      note: "Secret words",
    });
  const night = (day: string, minutes: number) =>
    rec("sleep", "sleep-" + day, {
      ...{ day, minutes, bed: "", wake: "", quality: null },
      note: "",
    });
  const lift = block("lift", "Secret words", "2026-03-17", "18:00", {
    status: "Done",
  });
  const plan = planOf("plan", lift, "Gym", ["Row", "Squat"]);
  const saved = await s.call(
    "save",
    {
      rev: 0,
      data: {
        items: [lift, block("open", "Errand", today, "19:00")],
        modes: { "2026-03-16": "Minimum" },
      },
    },
    cookie,
  );
  assert.equal(saved.status, 200);
  const tracked = await s.call(
    "track",
    {
      rev: 1,
      changes: [
        ride("a", "2026-03-16", 20.5),
        ride("b", today, 10),
        ride("last", "2026-03-10", 40),
        // Thursday of last week has no day to compare with yet.
        ride("later", "2026-03-12", 99),
        night("2026-03-16", 400),
        night("2026-03-17", 440),
      ],
    },
    cookie,
  );
  assert.equal(tracked.status, 200);
  // The plan and its log, and what Garmin saw: one ride on a day that has one
  // by hand, one on a day without, and a night that was not logged.
  const [{ id }] = (
    await s.db.query<{ id: number }>("SELECT id FROM users WHERE name='digest'")
  ).rows;
  for (const r of [
    plan,
    ...logsOf(plan, "2026-03-17", [{ sets: lifted(40) }, {}]),
  ])
    await s.db.query(
      "INSERT INTO records(owner,kind,id,parent,archived,body) VALUES($1,$2,$3,$4,false,$5)",
      [id, r.kind, r.id, r.parent, r.body],
    );
  for (const [day, type] of [
    ["2026-03-16", "road_biking"],
    ["2026-03-17", "cycling"],
    ["2026-03-17", "running"],
  ])
    await s.db.query(
      "INSERT INTO garmin_activities(owner,external_id,day,summary) VALUES($1,$2,$3,$4)",
      [id, day + type, day, { type, km: 5, minutes: 15, avgHr: null }],
    );
  await s.db.query(
    "INSERT INTO garmin_days(owner,day,metrics) VALUES($1,$2,$3)",
    [id, today, { sleepMinutes: 300 }],
  );

  const secret = await grant(s, cookie, ["note"]);
  const { status, value } = await callTool(s, secret, "get_daily_digest");
  assert.equal(status, 200);
  assert.equal(value.day, today);
  const { week, lastWeekSameDays: last } = value;
  assert.deepEqual(
    [week.from, week.to, last.from, last.to],
    ["2026-03-16", today, "2026-03-09", "2026-03-11"],
  );
  assert.deepEqual([week.rides, week.rideKm, week.rideMinutes], [3, 35.5, 135]);
  assert.deepEqual([last.rides, last.rideKm], [1, 40]);
  assert.deepEqual([week.nightsLogged, week.sleepMinutesPerNight], [3, 380]);
  assert.deepEqual([week.gymDays, last.gymDays], [1, null]);
  assert.deepEqual([week.blocksPlanned, week.blocksDone], [2, 1]);
  assert.equal(week.minimumDays, 1);
  // Nothing logged is not zero.
  assert.deepEqual(
    [week.weightKg, week.recalls, last.nightsLogged],
    [null, null, null],
  );
  assert(!/Secret|Errand|Row/.test(JSON.stringify(value)));
  // Nobody else's.
  const theirs = await callTool(
    s,
    await grant(s, other, ["note"]),
    "get_daily_digest",
  );
  assert.equal(theirs.value.week.rides, null);
});

test("a note needs its permission, is short, and changes no record", async (t) => {
  const s = await startServer();
  t.after(s.stop);
  const cookie = await s.join("writer");
  const stranger = await s.join("reader");
  const before = await s.read(cookie);
  const secret = await grant(s, cookie, ["note"]);
  const save = (args: object, bearer = secret) =>
    callTool(s, bearer, "save_daily_note", args).then((r) => r.status);

  const names = (await call(s, secret, "tools/list")).body.result.tools.map(
    (x: { name: string }) => x.name,
  );
  assert.deepEqual(names, ["get_daily_digest", "save_daily_note"]);
  for (const scope of ["planning", "summaries"]) {
    const plain = await grant(s, cookie, [scope]);
    assert.equal(await save({ day: today, text: "No" }, plain), 403);
    assert.equal((await callTool(s, plain, "get_daily_digest")).status, 403);
  }

  for (const args of [
    { day: today },
    { day: today, text: "  " },
    { day: today, text: "x".repeat(601) },
    { day: today, text: "a\0b" },
    { day: today, text: 5 },
    { day: "2026-03-19", text: "Tomorrow" },
    { day: "2026-03-16", text: "Too old" },
    { day: today, text: "Fine", owner: "2" },
  ])
    assert.equal(await save(args), 400, JSON.stringify(args).slice(0, 60));
  assert.equal(await noteOf(s, cookie), null);

  assert.equal(await save({ day: "2026-03-17", text: "Tuesday" }), 200);
  assert.equal(await save({ day: today, text: "First" }), 200);
  assert.equal(await save({ day: today, text: " <b>Second</b> " }), 200);
  const note = await noteOf(s, cookie);
  assert.deepEqual(
    [note.day, note.text, note.source],
    [today, "<b>Second</b>", "Assistant"],
  );
  assert.equal(await noteOf(s, stranger), null);
  const after = await s.read(cookie);
  assert.deepEqual([after.rev, after.records], [before.rev, before.records]);

  // Only its owner removes it, and the day before stays.
  await s.call("dailyNote", { remove: today }, stranger);
  assert.equal((await noteOf(s, cookie)).text, "<b>Second</b>");
  await s.call("dailyNote", { remove: today }, cookie);
  assert.equal((await noteOf(s, cookie)).text, "Tuesday");
  assert.equal(
    (await s.call("dailyNote", { from: "x", to: today }, cookie)).status,
    400,
  );
  assert.equal((await s.call("dailyNote", { remove: today })).status, 401);

  // An account that is removed takes its notes along.
  const gone = await s.call(
    "access",
    {
      action: "removeAccount",
      password: "Test-only-passphrase",
      confirm: "DELETE",
    },
    cookie,
  );
  assert.equal(gone.status, 200);
  const { rows } = await s.db.query("SELECT 1 FROM daily_notes");
  assert.equal(rows.length, 0);
});

test("a connected app gets the daily note only while the owner allows it", async (t) => {
  const s = await startServer();
  t.after(s.stop);
  const cookie = await s.join("connected");
  const stranger = await s.join("outsider");
  await grant(s, cookie, ["planning"]);
  const access = async (body: object, as = cookie) => {
    const answer = await s.call("access", body, as);
    return { status: answer.status, body: await answer.json() };
  };
  const [{ id }] = (await access({ action: "list" })).body.keys;
  const [{ id: owner }] = (
    await s.db.query<{ id: number }>(
      "SELECT id FROM users WHERE name='connected'",
    )
  ).rows;
  const client = randomUUID();
  const bearer = "dko_at_test";
  await s.db.query(
    "INSERT INTO oauth_clients(id,name,redirects) VALUES($1,'ChatGPT','[]')",
    [client],
  );
  await s.db.query(
    "INSERT INTO oauth_tokens(digest,client_id,grant_id,owner,family,kind,expires) VALUES($1,$2,$3,$4,$5,'access',now()+'1 hour'::interval)",
    [
      createHash("sha256").update(bearer).digest("hex"),
      ...[client, id, owner, randomUUID()],
    ],
  );
  const tools = async () =>
    (await call(s, bearer, "tools/list")).body.result.tools.map(
      (x: { name: string }) => x.name,
    ) as string[];
  const planning = await tools();
  assert(planning.includes("get_planning_context"));
  assert(!planning.includes("save_daily_note"));

  assert.equal(
    (await access({ action: "allowNote", id }, stranger)).status,
    404,
  );
  const allowed = await access({ action: "allowNote", id });
  assert.equal(allowed.body.apps[0].note, true);
  // Planning goes on as before, with the two tools beside it.
  assert.deepEqual(await tools(), [
    ...planning,
    "get_daily_digest",
    "save_daily_note",
  ]);
  const text = "Two rides, one more than last week.";
  assert.equal(
    (await callTool(s, bearer, "save_daily_note", { day: today, text })).status,
    200,
  );
  assert.equal((await noteOf(s, cookie)).source, "ChatGPT");

  const stopped = await access({ action: "stopNote", id });
  assert.equal(stopped.body.apps[0].note, false);
  assert.deepEqual(await tools(), planning);
  assert.equal(
    (await callTool(s, bearer, "save_daily_note", { day: today, text })).status,
    403,
  );
  // A key with other permissions is not turned into one of an app.
  await grant(s, cookie, ["planning", "logs"]);
  const wide = (await access({ action: "list" })).body.keys.find(
    (k: { scopes: string[] }) => k.scopes.includes("logs"),
  );
  assert.equal((await access({ action: "stopNote", id: wide.id })).status, 404);
});
