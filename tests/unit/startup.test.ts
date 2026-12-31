import assert from "node:assert/strict";
import { test } from "node:test";
import { waitForDatabase } from "../../src/db/database.ts";

test("startup waits for Docker DNS and PostgreSQL without replaying writes", async () => {
  const errors = ["ENOTFOUND", "ECONNREFUSED", "57P03"];
  let probes = 0;
  await waitForDatabase(async (sql) => {
    assert.equal(sql, "SELECT 1");
    const code = errors[probes++];
    if (code) throw Object.assign(Error(), { code });
    return [];
  }, 0);
  assert.equal(probes, 4);
});

test("startup stops immediately on bad credentials and bounds transient failures", async () => {
  for (const [code, attempts] of [
    ["28P01", 1],
    ["EAI_AGAIN", 10],
  ] as const) {
    let calls = 0;
    const failure = Object.assign(Error(), { code });
    await assert.rejects(
      waitForDatabase(async () => {
        calls++;
        throw failure;
      }, 0),
      failure,
    );
    assert.equal(calls, attempts);
  }
});
