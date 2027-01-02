import assert from "node:assert/strict";
import { test } from "node:test";
import { curve, stretch } from "../../web/ui/motion/curve.ts";

test("a line never passes the values it joins, and stops at a gap", () => {
  const ys = [80, 20, 20, 95, 90, 91, 10];
  const spots = ys.map((y, x) => ({ x: x * 10, y }));
  const [run] = curve(spots);
  const parts = [...run.line.matchAll(/C([^C]+)/g)].map((m) =>
    m[1].split(" ").map(Number),
  );
  assert.equal(parts.length, ys.length - 1);
  parts.forEach(([, y1, , y2, , y], i) => {
    const [low, high] = [Math.min(ys[i], y), Math.max(ys[i], y)];
    for (const handle of [y1, y2])
      assert(handle >= low - 0.01 && handle <= high + 0.01);
    assert.equal(y, ys[i + 1]);
  });
  const runs = curve([spots[0], null, spots[2], spots[3], null]);
  assert.deepEqual(
    runs.map((r) => r.single),
    [true, false],
  );
});

test("values of one range become those of another without leaving their place", () => {
  assert.deepEqual(stretch([0, 10], 3), [0, 5, 10]);
  assert.deepEqual(stretch([1, 2, 3], 3), [1, 2, 3]);
  assert.deepEqual(stretch([null, 4], 2), [null, 4]);
  assert.deepEqual(stretch([7], 2), [7, 7]);
});
