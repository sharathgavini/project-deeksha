import assert from "node:assert/strict";
import { test } from "node:test";
import { moves, type Move } from "../../src/contracts/exercises.ts";
import {
  exactDemo,
  extent,
  frames,
  loopFrames,
  movements,
  size,
  suggest,
  type Joint,
  type Point,
} from "../../web/features/exercises/moves.ts";
import { before, fingerprint } from "../fixtures/movements.ts";

const close = (a: Point, b: Point, within = 0.001) =>
  Math.hypot(a[0] - b[0], a[1] - b[1]) <= within;
// The end of a chain of joints at the start, middle or end of a repetition.
function endOf(move: Move, i: number, chain: [Joint, number][]): Point {
  const { hip, turns } = frames(movements[move]);
  let [x, y] = hip[i];
  let angle = 0;
  for (const [joint, length] of chain) {
    angle += (turns[joint]![i] * Math.PI) / 180;
    x += Math.cos(angle) * length;
    y += Math.sin(angle) * length;
  }
  return [x, y];
}
const thigh = (leg: "leg" | "leg2"): [Joint, number] => [
  `${leg}Upper`,
  size.leg,
];
const shin = (leg: "leg" | "leg2"): [Joint, number] => [
  `${leg}Lower`,
  size.leg,
];

test("movements from before REHAB-2 are computed exactly as they were", () => {
  assert.equal(Object.keys(before).length, 64);
  for (const move of Object.keys(before) as Move[])
    assert.equal(fingerprint(move), before[move], move);
});

test("a band between two parts of the body stays on both of them", () => {
  const banded = moves.filter((move) => movements[move].loop);
  assert.equal(banded.length, 7);
  for (const move of banded) {
    const { loop } = movements[move];
    const all = loopFrames(movements[move]);
    assert.equal(all.length, 9);
    for (const i of [0, 1, 2]) {
      const { at, angle, length } = all[i * 4];
      const turn = (angle * Math.PI) / 180;
      const end: Point = [
        at[0] + Math.cos(turn) * length,
        at[1] + Math.sin(turn) * length,
      ];
      const [start, finish] =
        loop === "hands"
          ? (["arm2", "arm"] as const).map((arm) =>
              endOf(move, i, [
                ["torso", size.torso],
                [`${arm}Upper`, size.arm],
                [`${arm}Lower`, size.arm],
              ]),
            )
          : loop === "foot-hand"
            ? [
                endOf(move, i, [
                  thigh("leg"),
                  shin("leg"),
                  ["foot", size.foot / 2],
                ]),
                endOf(move, i, [
                  ["torso", size.torso],
                  ["armUpper", size.arm],
                  ["armLower", size.arm],
                ]),
              ]
            : (["leg", "leg2"] as const).map((leg) =>
                endOf(
                  move,
                  i,
                  loop === "knees" ? [thigh(leg)] : [thigh(leg), shin(leg)],
                ),
              );
      assert(close(at, start), `${move} starts off the body at ${i}`);
      assert(close(end, finish), `${move} ends off the body at ${i}`);
    }
    // No sudden turn between two moments.
    for (let i = 1; i < 9; i++)
      assert(Math.abs(all[i].angle - all[i - 1].angle) < 45, move);
  }
});

test("bands, balls and a bent wrist are inside the picture", () => {
  for (const move of moves) {
    const movement = movements[move];
    const { x, y, width, height } = extent(movement);
    const inside = ([px, py]: Point, r: number) =>
      px - r >= x - 0.001 &&
      px + r <= x + width + 0.001 &&
      py - r >= y - 0.001 &&
      py + r <= y + height + 0.001;
    for (const { at, angle, length } of loopFrames(movement)) {
      const turn = (angle * Math.PI) / 180;
      assert(inside(at, 0.2), move);
      assert(
        inside(
          [at[0] + Math.cos(turn) * length, at[1] + Math.sin(turn) * length],
          0.2,
        ),
        move,
      );
    }
    for (const { r, from, to } of movement.round ?? [])
      assert(inside(from, r) && inside(to, r), move);
    if (movement.from.hand === undefined) continue;
    for (const i of [0, 1, 2])
      assert(
        inside(
          endOf(move, i, [
            ["torso", size.torso],
            ["armUpper", size.arm],
            ["armLower", size.arm],
            ["hand", size.hand],
          ]),
          movement.load ? size.load : 0.4,
        ),
        move,
      );
  }
});

test("a new movement is the first match for its label, and no other's", () => {
  const added = moves.filter((move) => !(move in before));
  assert.equal(added.length, 34);
  for (const move of added) {
    assert.equal(movements[move].group, "Rehab");
    assert.deepEqual(suggest(movements[move].label), [move]);
  }
  for (const [name, move] of [
    ["Banded knee extension", "move:bandedKneeExtension"],
    ["Knee extension", "move:legExtension"],
    ["Banded clamshells", "move:bandedClamshell"],
    ["Clamshells", "move:clamshell"],
    ["Cobra press-up", "move:cobra"],
    ["Press-up", ""],
    ["Banded shoulder external rotation", "move:bandedExternalRotation"],
    ["Shoulder external rotation", "move:externalRotation"],
    ["Curl-up with raised arms", "move:armsUpCurl"],
    ["Curl-up", "move:curlUp"],
    // Each could be done in more than one way.
    ["Wrist stretch", ""],
    ["Ball squeeze", ""],
    ["Thoracic extension", ""],
  ])
    assert.equal(exactDemo(name), move, name);
  for (const [name, move] of [
    ["Calf stretch", "calfStretch"],
    ["Side plank", "sidePlank"],
    ["Knee to chest", "kneeToChest"],
    ["Straight leg raise", "straightLegRaise"],
    ["Hamstring stretch", "hamstringStretch"],
    ["Push-ups", "pushUp"],
    ["Banded internal rotation", "externalRotation"],
  ])
    assert.deepEqual(suggest(name), [move], name);
});
