import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleRoutine } from "../../scripts/sample.ts";
import type { Item } from "../../src/contracts/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { read } from "../../src/planner.ts";
import { readRecords, writeBoth } from "../../src/records.ts";
import { planFrom } from "../../web/features/agenda/routines.ts";
import {
  attachments,
  copyWeek,
  empty,
  resolve,
  unchanged,
} from "../../web/features/week/draft.ts";
import { block, find, from, last, to, today } from "../fixtures/week.ts";
import { createDatabase } from "../helpers/database.ts";

test("a confirmed week lands once, with routines but no logs", async () => {
  const db = await createDatabase(["a"]);
  try {
    await db.query(
      "INSERT INTO sessions(owner,token,expires) VALUES(1,'t',now()+interval '1 day')",
    );
    const state = async () => ({
      ...(await db.query<any>(read, ["t"])).rows[0],
      records: (await db.query<any>(readRecords, [1])).rows[0].records as Rec[],
    });
    const data = last();
    const gym = find(data.items, from + "-1");
    const library = sampleRoutine.find(
      (r) => r.kind === "routine",
    ) as Rec<"routine">;
    const plan = planFrom(library, sampleRoutine, gym);
    const log: Rec = {
      kind: "progress",
      id: plan.id + "-1",
      parent: plan.id,
      archived: false,
      body: { step: "1", state: "Done", actual: "10 min", note: "", day: from },
    };
    const both = (items: Item[], changes: Rec[], rev: number) =>
      db.query<any>(writeBoth, [
        JSON.stringify({ items, modes: data.modes }),
        1,
        rev,
        JSON.stringify(changes),
      ]);
    await both(data.items, [...sampleRoutine, plan], 0);
    await both([], [log], 1);
    const before = await state();
    const draft = copyWeek(before.data, before.records, empty, from, to, today);
    const { added, changed } = resolve(before.data, draft);
    const plans = attachments(before.data, before.records, draft);
    assert.deepEqual(
      plans.map((r: Rec) => [r.kind, r.parent, (r.body as any).entry]),
      [["plan", library.id, to + "-1"]],
    );
    assert.notEqual(plans[0].id, plan.id);
    assert.equal((await both([...added, ...changed], plans, 2)).rows.length, 1);
    // The second confirm of the same draft is refused as a whole.
    assert.equal((await both([...added, ...changed], plans, 2)).rows.length, 0);
    const after = await state();
    assert.equal(
      after.data.items.length,
      before.data.items.length + added.length,
    );
    assert.equal(
      after.records.filter((r: Rec) => r.kind === "progress").length,
      1,
    );
    assert(
      unchanged(
        copyWeek(after.data, after.records, empty, from, to, today),
        after.data,
        after.records,
      ),
    );
    assert(unchanged(draft, after.data, after.records));
    // A clash in the records leaves the entries alone too.
    const extra = { ...block, id: "extra", date: to };
    await assert.rejects(
      both([extra], [{ ...plans[0], id: "second-plan" }], after.rev),
    );
    assert.deepEqual(await state(), after);
  } finally {
    await db.close();
  }
});
