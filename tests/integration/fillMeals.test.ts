import assert from "node:assert/strict";
import { test } from "node:test";
import { connect, fillMeals } from "../../scripts/fill.ts";
import type { Home } from "../../src/contracts/household.ts";
import { inWeek, skipped } from "../../web/features/household/meals.ts";
import { shift } from "../../web/shared/dates.ts";
import { password, startServer } from "../helpers/server.ts";

const today = "2026-03-18";
test("made-up meals are added once to a household and come out again", async (t) => {
  const server = await startServer();
  t.after(() => {
    delete process.env.TEST_DAY;
    return server.stop();
  });
  for (const name of ["amber", "indigo"]) await server.join(name);
  const enter = (name: string) =>
    connect(server.origin, server.origin, { name, password });
  const [amber, indigo] = [await enter("amber"), await enter("indigo")];
  const state = async (who = amber) => who.read(shift(today, -60));

  assert.deepEqual(await fillMeals(amber, today, false), {
    ...{ shared: 10, own: 6, photos: 4 },
  });
  assert.deepEqual(await fillMeals(amber, today, false), {
    ...{ shared: 0, own: 0, photos: 0 },
  });
  // The other one joins and gets only what is their own.
  const { code } = await amber.call("home", { action: "invite" });
  await indigo.call("home", { action: "join", code });
  assert.deepEqual(await fillMeals(indigo, today, false), {
    ...{ shared: 1, own: 6, photos: 4 },
  });
  const both = (await state()).home as Home;
  const all = inWeek(both, "2026-03-16");
  assert(all.length > 8);
  assert(all.every((d) => d.body.title.startsWith("Sample: ")));
  const later = shift(today, 30);
  assert(skipped(both, today, later).length > 0, "a repeat skips a day");
  const { state: seen } = await state(indigo);
  for (const r of seen.records)
    if ("title" in r.body) assert.match(r.body.title, /^Sample: /);

  // Two days on, what is over stays and the rest goes.
  const next = shift(today, 2);
  process.env.TEST_DAY = next;
  const before = inWeek(both, "2026-03-16").filter((d) => d.body.day < next);
  await fillMeals(amber, next, true);
  await fillMeals(indigo, next, true);
  const after = (await state()).home as Home;
  assert.deepEqual(inWeek(after, "2026-03-16"), before);
  for (const who of [amber, indigo])
    assert((await state(who)).state.records.every((r) => r.archived));
  const photos = await server.db.query("SELECT 1 FROM photos");
  assert.equal(photos.rows.length, 0);
  // And once more from the start.
  assert.deepEqual(await fillMeals(amber, next, false), {
    ...{ shared: 10, own: 6, photos: 4 },
  });
});
