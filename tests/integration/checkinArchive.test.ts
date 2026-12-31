import { test } from "node:test";
import assert from "node:assert/strict";
import type { Rec } from "../../src/contracts/records.ts";
import { startServer } from "../helpers/server.ts";
import { report } from "../../web/features/progress/progressMetrics.ts";

test("an archived check-in can be loaded and restored without counting its weight", async (t) => {
  const s = await startServer();
  t.after(s.stop);
  const cookie = await s.join("testing");
  const day = "2025-03-12";
  const record: Rec<"checkin"> = {
    kind: "checkin",
    id: "checkin-" + day,
    archived: false,
    parent: null,
    body: { day, kg: 78, life: 45, foodComplete: true, dayType: "Work" },
  };
  for (const archived of [false, true, false]) {
    const { rev } = await s.read(cookie);
    const row = { ...record, archived };
    const saved = await s.call("track", { rev, changes: [row] }, cookie);
    assert.equal(saved.status, 200);
    const history = await s.call(
      "history",
      { view: "period", lanes: ["review"], from: day, to: day },
      cookie,
    );
    assert.equal(history.status, 200);
    const { records } = await history.json();
    assert.deepEqual(records, [row]);
    assert.equal(
      report(records, [], {}, day).now.weight.value,
      archived ? null : 78,
    );
  }
});
