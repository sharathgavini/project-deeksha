import assert from "node:assert/strict";
import { test } from "node:test";
import { circles, misplaced } from "../../scripts/structure.ts";

test("an import against the direction of the folders is reported", () => {
  const contracts = "src/contracts/plan.ts";
  const allowed = new Map([
    ["src/planner.ts", [contracts]],
    ["web/ui/Drawer.tsx", ["web/shared/dates.ts"]],
    ["web/features/food/Food.tsx", ["web/features/nutrition/portions.ts"]],
    ["web/app/App.tsx", ["web/features/week/WeekPlan.tsx"]],
    ["web/main.tsx", ["web/app/App.tsx"]],
  ]);
  assert.deepEqual(misplaced(allowed), []);
  for (const [file, target] of [
    [contracts, "src/planner.ts"],
    ["src/planner.ts", "web/shared/dates.ts"],
    ["web/shared/dates.ts", "web/ui/Drawer.tsx"],
    ["web/ui/Drawer.tsx", "web/features/food/Food.tsx"],
    ["web/features/nutrition/portions.ts", "web/features/food/Food.tsx"],
    ["web/features/food/Food.tsx", "web/app/api.ts"],
    ["web/app/api.ts", "src/records.ts"],
    ["src/app.ts", "src/server.ts"],
    ["web/features/unknown/New.tsx", contracts],
  ])
    assert.equal(misplaced(new Map([[file, [target]]])).length, 1, file);
});

test("files that import each other in a circle are reported once", () => {
  const a = "web/shared/a.ts";
  const b = "web/shared/b.ts";
  const c = "web/shared/c.ts";
  const chain: [string, string[]][] = [
    [a, [b, c]],
    [b, [c]],
  ];
  assert.deepEqual(circles(new Map(chain)), []);
  assert.deepEqual(circles(new Map([...chain, [c, [a]]])), [
    [a, b, c, a].join(" > "),
  ]);
});
