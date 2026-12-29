import assert from "node:assert/strict";
import { test } from "node:test";
import { validChanges, type Rec } from "../../src/contracts/records.ts";
import { report } from "../../web/features/progress/progressMetrics.ts";
import { weekProgress } from "../../web/features/progress/weekProgress.ts";
test("weekly targets use Monday, stay private to their week and keep unlogged figures missing", () => {
  const day = "2026-01-05";
  const target: Rec<"weeklyTarget"> = {
    kind: "weeklyTarget",
    id: "weeklyTarget-" + day,
    parent: null,
    archived: false,
    body: { day, exercise: "", targets: { cycling: 100, learning: 85 } },
  };
  assert(validChanges([target]));
  assert(
    !validChanges([
      { ...target, body: { ...target.body, targets: { learning: 110 } } },
    ]),
  );
  assert(
    !validChanges([
      {
        ...target,
        id: "weeklyTarget-2026-01-06",
        body: { ...target.body, day: "2026-01-06" },
      },
    ]),
  );
  const records: Rec[] = [
    target,
    ...[20, 30].map((km, index) => ({
      kind: "ride" as const,
      id: "ride-" + index,
      parent: null,
      archived: false,
      body: {
        day,
        km,
        time: "",
        minutes: null,
        power: null,
        entry: "",
        note: "",
      },
    })),
  ];
  const weekly = (end: string) =>
    weekProgress(report(records, [], {}, end), {
      records,
      items: [],
      modes: {},
    }).weeklyNote.targets;
  assert.equal(weekly(day).find((t) => t.metric === "cycling")?.actual, 50);
  assert.equal(weekly(day).find((t) => t.metric === "learning")?.actual, null);
  assert.deepEqual(weekly("2026-01-12"), []);
});
