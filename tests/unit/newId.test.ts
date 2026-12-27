import assert from "node:assert/strict";
import { test } from "node:test";
import { newId, withIds, type Ids } from "../../web/shared/newId.ts";

test("a form makes the same rows on each try, and another form makes others", () => {
  const made = (ids: Ids, kinds: string[]) => {
    let list: string[] = [];
    withIds(ids, () => (list = kinds.map(newId)));
    return list;
  };
  const ids: Ids = {};
  const first = made(ids, ["stage", "application", "stage"]);
  assert.equal(new Set(first).size, 3);
  assert.deepEqual(made(ids, ["stage", "application", "stage"]), first);
  // A try that needs fewer rows of one kind keeps the IDs of the others.
  assert.deepEqual(made(ids, ["application"]), [first[1]]);
  assert.notDeepEqual(made({}, ["application"]), [first[1]]);
  // A submit that stops with a message leaves nothing behind.
  assert.throws(() =>
    withIds(ids, () => {
      throw Error("Give at least one person a portion.");
    }),
  );
  assert.notEqual(newId("application"), first[1]);
});
