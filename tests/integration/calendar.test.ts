import assert from "node:assert/strict";
import { test } from "node:test";
import { openStore } from "../helpers/database.ts";
import { calendarRoute, scope } from "../../src/planning/calendar.ts";
import { suggestArea } from "../../src/planning/suggest.ts";
import { createServer } from "node:http";
import { once } from "node:events";

test("Google personal Calendar fixture: consent, one occurrence, no echo, conflict and cancellation", async (t) => {
  const { db, query } = await openStore();
  t.after(() => db.close());
  await query("INSERT INTO users(name) VALUES ('a'),('b')");
  await query(`INSERT INTO entries(owner,id,title,area,day,at_time,status,note,kind,timing)
 VALUES(1,'one','First','Learn','2026-03-18','09:00','Pending','private','block','{"minutes":30}'),(2,'one','Other','Learn','2026-03-18','09:00','Pending','','block','{"minutes":30}')`);
  let event: Record<string, unknown> = {};
  let writes = 0;
  const fixture: typeof fetch = async (input, opts) => {
    const url = String(input);
    if (url.endsWith("/token"))
      return Response.json({
        access_token: "fixture",
        expires_in: 3600,
        scope,
      });
    if (url.endsWith("/calendars"))
      return Response.json({ id: "fixture@example" });
    assert.match(url, /calendars\/fixture%40example\/events/);
    if (opts?.body) {
      writes++;
      event = { ...JSON.parse(String(opts.body)), etag: "v1" };
    }
    return Response.json(event);
  };
  const call = calendarRoute(
    query,
    "https://example.test",
    { id: "client", secret: "fixture" },
    fixture,
  );
  const [, link] = await call("1", { action: "connect" });
  assert(link && "url" in link && link.url);
  const auth = new URL(link.url);
  assert.equal(auth.searchParams.get("scope"), scope);
  const token = {
    action: "authorize",
    code: "x",
    state: auth.searchParams.get("state"),
  };
  assert.equal((await call("2", token))[0], 403);
  assert.equal((await call("1", token))[0], 200);
  assert.equal((await call("1", token))[0], 403);
  const sync = { action: "sync", entry: "one", alert: 15 };
  assert.equal((await call("2", sync))[0], 403);
  assert.equal((await call("1", sync))[0], 200);
  assert.equal(JSON.stringify(event).includes("private"), false);
  assert.deepEqual(event.reminders, {
    useDefault: false,
    overrides: [{ method: "popup", minutes: 15 }],
  });
  await call("1", sync);
  assert.equal(writes, 1);
  event = {
    ...event,
    summary: "Edited",
    etag: "v2",
    recurringEventId: "series",
  };
  assert.equal((await call("1", sync))[0], 200);
  const entries = await query("SELECT title FROM entries ORDER BY owner");
  assert.deepEqual(entries, [{ title: "Edited" }, { title: "Other" }]);
  await query("UPDATE entries SET title='Local' WHERE owner=1");
  event = { ...event, summary: "Remote", etag: "v3" };
  assert.equal((await call("1", sync))[0], 409);
  await query("UPDATE entries SET title='Edited' WHERE owner=1");
  event = { ...event, status: "cancelled" };
  assert.equal((await call("1", sync))[0], 200);
  assert.deepEqual(await query("SELECT status FROM entries WHERE owner=1"), [
    { status: "Skipped" },
  ]);
  assert.equal((await call("1", { action: "disconnect" }))[0], 200);
  assert.equal((await call("1", sync))[0], 403);
});

test("selected text classification against a loopback stub only", async (t) => {
  let sent = "";
  const stub = createServer(async (req, res) => {
    for await (const part of req) sent += part;
    res.end(JSON.stringify({ choices: [{ message: { content: "Learn" } }] }));
  }).listen(0, "127.0.0.1");
  t.after(() => {
    stub.close();
  });
  await once(stub, "listening");
  const addr = stub.address();
  assert(addr && typeof addr !== "string");
  const result = await suggestArea(
    { url: "http://127.0.0.1:" + addr.port, name: "fixture" },
    "one topic",
  );
  assert.deepEqual(result, [200, { category: "Learn" }]);
  assert.equal(JSON.parse(sent).messages.at(-1).content, "one topic");
});
