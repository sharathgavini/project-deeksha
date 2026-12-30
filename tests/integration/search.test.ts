import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleChanges } from "../../scripts/sample.ts";
import { startServer } from "../helpers/server.ts";

test("record search matches case-insensitive values and excludes other owners and archives", async (t) => {
  const s = await startServer();
  t.after(s.stop);
  const owner = await s.join("searcher");
  const stranger = await s.join("different");
  const changes = sampleChanges("2024-01-01");
  const topic = changes.find((r) => r.id === "idempotency")!;
  assert.equal((await s.call("track", { rev: 0, changes }, owner)).status, 200);
  const find = async (cookie: string, text: string) => {
    const res = await s.call("history", { view: "search", text }, cookie);
    assert.equal(res.status, 200);
    return (await res.json()).records;
  };
  assert.equal((await find(owner, "IDEMPOTENCY key"))[0].id, topic.id);
  assert.equal((await find(owner, "empty input"))[0].kind, "log");
  assert.deepEqual(await find(stranger, "IDEMPOTENCY key"), []);
  assert.equal(
    (
      await s.call(
        "track",
        { rev: 1, changes: [{ ...topic, archived: true }] },
        owner,
      )
    ).status,
    200,
  );
  assert.deepEqual(await find(owner, "IDEMPOTENCY key"), []);
});
