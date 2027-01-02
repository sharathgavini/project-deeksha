import assert from "node:assert/strict";
import { test } from "node:test";
import type { Measure } from "../../../src/contracts/progress.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import {
  insights,
  standouts,
} from "../../../web/features/progress/figureInsights.ts";
import { report } from "../../../web/features/progress/progressMetrics.ts";
import { shift, shortDate } from "../../../web/shared/dates.ts";

const wednesday = "2026-12-23";
const week = (n: number) => shift("2026-12-21", 7 * (n - 7));
// One ride or weigh-in on the Monday of each week, the eighth being this one.
const rides = (...km: (number | null)[]) =>
  km.flatMap((v, i) =>
    v === null
      ? []
      : [
          {
            kind: "ride",
            id: "r" + i,
            parent: null,
            archived: false,
            body: { day: week(i), km: v },
          } as unknown as Rec,
        ],
  );
const weights = (...kg: number[]) =>
  kg.map(
    (v, i) =>
      ({
        kind: "checkin",
        id: "w" + i,
        parent: null,
        archived: false,
        body: { day: week(i), kg: v },
      }) as unknown as Rec,
  );
const of = (
  k: Measure,
  records: Rec[],
  end = wednesday,
  goal?: Parameters<typeof insights>[2],
) => insights(report(records, [], {}, end), k, goal).map((i) => i.text);

test("the best week is named, and a running week is not called low", () => {
  const said = of("cycling", rides(40, 60, 90, 50, 70, 60, 80, 5));
  assert(
    said.includes("Best week: 90 km, up to " + shortDate("2026-11-22") + "."),
    said.join("\n"),
  );
  assert(!said.some((s) => /down/.test(s)), said.join("\n"));
  assert(said.includes("A usual week is 64.3 km."), said.join("\n"));
});

test("a running week that already beats the others is said to", () => {
  const said = of("cycling", rides(40, 60, 90, 50, 70, 60, 80, 95));
  assert(
    said.includes("Already the best week of the last 8, with 95 km."),
    said.join("\n"),
  );
});

test("weeks in a row count whole weeks without a gap", () => {
  const up = of("cycling", rides(40, 60, 30, 40, 50, 60, 70, 1));
  assert(
    up.includes("Four weeks in a row up, from 30 km to 70 km."),
    up.join("\n"),
  );
  const gap = of("cycling", rides(40, 60, 30, 40, null, 60, 70, 1));
  assert(!gap.some((s) => /in a row/.test(s)), gap.join("\n"));
  // On the Sunday this week is whole as well.
  const sunday = of(
    "cycling",
    rides(40, 60, 30, 40, 50, 60, 70, 80),
    "2026-12-27",
  );
  assert(
    sunday.includes("Five weeks in a row up, from 30 km to 80 km."),
    sunday.join("\n"),
  );
});

test("the pace of a goal is told only when it leads there", () => {
  const goal = {
    metric: "weight",
    start: 84,
    target: 78,
    from: "2026-11-01",
    due: "2027-02-01",
  } as Parameters<typeof insights>[2];
  const said = of(
    "weight",
    weights(84, 83.5, 83, 82.5, 82, 81.5, 81, 80.5),
    wednesday,
    goal,
  );
  assert(
    said.some((s) =>
      /^At the pace of the last four weeks, 78 kg comes around 31 Jan.*in time for 1 Feb/.test(
        s,
      ),
    ),
    said.join("\n"),
  );
  // Counted from last Sunday, this one would be over by Wednesday.
  const near = of(
    "weight",
    weights(81.5, 81, 80.5, 80, 79.5, 79, 78.1, 78.3),
    wednesday,
    goal,
  );
  assert(!near.some((s) => /pace/.test(s)), near.join("\n"));
  const away = of(
    "weight",
    weights(80, 80.5, 81, 81.5, 82, 82.5, 83, 84),
    wednesday,
    goal,
  );
  assert(!away.some((s) => /pace|reached/.test(s)), away.join("\n"));
});

test("too little says nothing, and what stands out is one for each measure", () => {
  assert.deepEqual(of("cycling", rides(null, null, null, null, 10, 20)), []);
  const r = report(
    [
      ...rides(40, 60, 90, 50, 60, 70, 80, 1),
      ...weights(84, 83, 82, 81, 80, 79, 78, 77),
    ],
    [],
    {},
    wednesday,
  );
  const found = standouts(r, () => undefined);
  assert.deepEqual(found.map((f) => f.measure).sort(), ["cycling", "weight"]);
});
