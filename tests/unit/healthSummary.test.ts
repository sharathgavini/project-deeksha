import assert from "node:assert/strict";
import { test } from "node:test";
import { summary } from "../../web/features/health/summary.ts";

const nothing = {
  ...{ km: null, minutes: null, rides: null, rideBlocks: 0, rideUnlogged: 0 },
  ...{ gym: null, gymBlocks: 0, gymUnlogged: 0, sleep: null, ftp: null },
  rehab: { done: 0, prescribed: 0, partial: 0 },
};
const said = (known: Partial<typeof nothing> | object) => {
  const { lines, missing } = summary({ ...nothing, ...known });
  return [lines.map((l) => `${l.name}: ${l.value} (${l.note})`), missing];
};

test("a finished block and its log are told once", () => {
  assert.deepEqual(
    said({
      ...{ km: 50.1, minutes: 134, rides: 3, rideBlocks: 3 },
      ...{ gym: 3, gymBlocks: 4, gymUnlogged: 1, sleep: 440, ftp: 196 },
      rehab: { done: 9, prescribed: 21, partial: 3 },
    }),
    [
      [
        "Cycling: 50.1 km (This week · 3 rides · 2 h 14 min)",
        "Gym: 3 sessions (This week · 1 more not logged)",
        "Rehab: 9 of 21 (Last 7 days · 3 partly)",
        "Sleep: 7 h 20 min (Last night)",
        "FTP: 196 W (Latest)",
      ],
      [],
    ],
  );
});

test("a missing figure is not a zero, and a zero is not missing", () => {
  assert.deepEqual(said({}), [[], ["Cycling", "Gym", "Sleep", "FTP"]]);
  assert.deepEqual(said({ rides: 1, km: 0 })[0], [
    "Cycling: 0 km (This week · 1 ride)",
  ]);
  assert.deepEqual(said({ rides: 2, rideBlocks: 2 })[0], [
    "Cycling: 2 rides (This week)",
  ]);
  assert.deepEqual(
    said({ rideBlocks: 2, rideUnlogged: 2, gymBlocks: 1, gymUnlogged: 1 })[0],
    [
      "Cycling: 2 done (This week · distance not logged)",
      "Gym: 1 done (This week · sets not logged)",
    ],
  );
});

test("an unlogged block is told beside an unrelated log", () => {
  assert.deepEqual(
    said({ rides: 1, km: 20, rideBlocks: 1, rideUnlogged: 1 })[0],
    ["Cycling: 20 km (This week · 1 ride · 1 more not logged)"],
  );
});
