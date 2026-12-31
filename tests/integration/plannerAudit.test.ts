import { test } from "node:test";
import assert from "node:assert/strict";
import type { Item } from "../../src/contracts/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { planFrom } from "../../web/features/agenda/routines.ts";
import { inverseWeek } from "../../web/features/week/inverseWeek.ts";
import { block, porridge } from "../fixtures/plan.ts";
import { stepLog } from "../fixtures/strength.ts";
import { source } from "../fixtures/weeklySources.ts";
import { startServer } from "../helpers/server.ts";

test("capture conversion and week undo are atomic, detached plans retain logs and targets leave rides", async (t) => {
  const server = await startServer();
  t.after(server.stop);
  const cookie = await server.join("planner");
  const save = async (rev: number, items: Item[], changes?: Rec[]) =>
    (
      await server.call(
        "save",
        { rev, data: { items, modes: {} }, changes },
        cookie,
      )
    ).status;
  const day = "2026-03-18";
  const capture: Item = {
    id: "in",
    title: "Oats",
    note: "",
    date: "",
    time: "",
    area: "Inbox",
    status: "Pending",
  };
  assert.equal(await save(0, [capture]), 200);
  const removed = { ...capture, removed: day };
  assert.equal(await save(0, [removed], [porridge]), 409);
  const before = await server.read(cookie);
  assert.equal(before.records.length, 0);
  assert.equal(before.data?.items[0].removed, undefined);
  assert.equal(await save(1, [removed], [porridge]), 200);
  const converted = await server.read(cookie);
  assert.equal(converted.records[0].kind, "recipe");
  assert.equal(converted.data?.items.length, 0);
  const gym = block("gym", "Rehab", day, "09:00");
  const ride = block("ride", "Ride", day, "12:00");
  const plan = planFrom(source[2] as Rec<"routine">, source, gym);
  const target: Rec<"rideTarget"> = {
    kind: "rideTarget",
    id: "target",
    archived: false,
    parent: null,
    body: { entry: ride.id, day, km: 15, minutes: null, power: null, note: "" },
  };
  const ridden: Rec<"ride"> = {
    ...target,
    kind: "ride",
    id: "ridden",
    body: { ...target.body, time: "12:30", km: 12 },
  };
  const progress = stepLog(plan.id, "1", day, { state: "Done" });
  assert.equal(
    await save(2, [gym, ride], [...source, plan, target, progress, ridden]),
    200,
  );
  const links = [plan, target].map((row) => ({ ...row, archived: true }));
  assert.equal(
    (await server.call("track", { rev: 3, changes: links }, cookie)).status,
    200,
  );
  const detached = await server.read(cookie);
  for (const r of [progress, ridden])
    assert.deepEqual(
      detached.records.find((x) => x.id === r.id),
      r,
    );
  const next = block("next", "Rehab", day, "16:00");
  const moved = { ...gym, time: "11:00" };
  const attached = planFrom(source[2] as Rec<"routine">, source, next);
  assert.equal(await save(4, [next, moved], [attached]), 200);
  const undo = inverseWeek([gym], [next, moved], [attached], day);
  assert.equal(await save(4, undo.items, undo.records), 409);
  assert.equal(await save(5, undo.items, undo.records), 200);
  const restored = await server.read(cookie);
  assert.equal(
    restored.data?.items.find((i) => i.id === gym.id)?.time,
    gym.time,
  );
  const gone = await (
    await server.call("history", { view: "entries", removed: true }, cookie)
  ).json();
  assert.equal(gone.items.find((i: Item) => i.id === next.id)?.removed, day);
  assert.equal(gone.items.find((i: Item) => i.id === capture.id)?.removed, day);
  assert.equal(
    restored.records.find((r) => r.id === attached.id)?.archived,
    true,
  );
});
