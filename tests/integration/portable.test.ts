import { test } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "../helpers/server.ts";
import { samplePhoto } from "../../scripts/samplePhoto.ts";

test("portable archive isolates owners and round trips photo sizes and Garmin history", async (t) => {
  const s = await startServer();
  t.after(s.stop);
  const a = await s.join("source"),
    b = await s.join("target");
  const id = "00000000-0000-4000-8000-000000000001";
  const small = samplePhoto(320),
    large = samplePhoto(1600);
  assert.equal((await s.photo(id, small, large, a)).status, 200);
  await s.db.query(
    "INSERT INTO garmin_days(owner,day,metrics) VALUES(1,'2024-02-29','{\"readiness\":54}')",
  );
  const url = s.origin + "/export?account=1&archive=1";
  assert.equal((await fetch(url, { headers: { cookie: b } })).status, 401);
  const file = await fetch(url, { headers: { cookie: a } });
  assert.equal(file.status, 200);
  const lines = (await file.text())
    .trim()
    .split("\n")
    .map((s) => JSON.parse(s));
  assert.equal(lines[0].version, 2);
  assert.equal(lines.at(-1).complete, true);
  const photo = lines.find((line) => line.photo);
  assert.equal(photo.photo, id);
  assert.deepEqual(Buffer.from(photo.small, "base64"), small);
  assert.deepEqual(Buffer.from(photo.bytes, "base64"), large);
  const recovery = lines.find((line) => line.recovery);
  const put = async (apply: boolean) =>
    s.call("restore", { rev: 0, page: recovery, apply }, b);
  assert.equal((await put(false)).status, 200);
  assert.equal((await put(true)).status, 200);
  assert.equal(
    (
      await s.db.query<{ metrics: { readiness: number } }>(
        "SELECT metrics FROM garmin_days WHERE owner=2",
      )
    ).rows[0].metrics.readiness,
    54,
  );
});
