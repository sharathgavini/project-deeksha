import assert from "node:assert/strict";
import test from "node:test";
import { validChanges, type Rec } from "../../../src/contracts/records.ts";
import {
  compareWeeks,
  fraction,
  report,
} from "../../../web/features/progress/progressMetrics.ts";
import { shift } from "../../../web/shared/dates.ts";

const end = "2026-12-23";
const check = (day: string, kg: number | null): Rec<"checkin"> => ({
  id: "checkin-" + day,
  kind: "checkin",
  parent: null,
  archived: false,
  body: { day, kg, life: null, foodComplete: false, dayType: "" },
});
test("Progress uses matching weekdays, keeps holes, and handles decreasing targets", () => {
  const rows = [
    check(end, 78),
    check(shift(end, -1), 80),
    check(shift(end, -7), 81),
    check(shift(end, -5), 90),
  ];
  const r = report(rows, [], {}, end);
  assert.equal(r.now.weight.value, 79);
  assert.equal(r.previous.weight.value, 81);
  assert.equal(r.weeks[6].weight.value, 85.5);
  assert.equal(r.weeks[5].weight.value, null);
  assert.equal(fraction(85, 75, 79), 60);
  assert.equal(compareWeeks(r, "weight", 75), "Improved");
  assert.equal(compareWeeks(r, "sleep"), "Not enough data");
  assert.equal(compareWeeks(r, "weight", 80, 85), "Improved");
  assert.equal(compareWeeks(r, "weight", 82, 85), "About the same");
  assert.equal(
    report(
      [...rows, { ...check(shift(end, -2), 99), archived: true }],
      [],
      {},
      end,
    ).now.weight.value,
    79,
  );
  assert(validChanges(rows));
  assert(!validChanges([check(end, -2)]));
  assert(!validChanges([{ ...rows[0], id: "another" }]));
});
test("No protein result until a day is complete, missing nutrients stay unknown", () => {
  const records: Rec[] = [
    check(end, null),
    {
      kind: "intake",
      id: "target",
      parent: null,
      archived: false,
      body: {
        from: end,
        kcal: null,
        protein: 80,
        carbs: null,
        fibre: null,
        fat: null,
        water: null,
        note: "",
      },
    },
    {
      kind: "food",
      id: "food",
      archived: false,
      parent: null,
      body: {
        day: end,
        title: "Breakfast",
        slot: "Breakfast",
        time: "",
        note: "",
        portions: 1,
        items: [
          {
            name: "Food",
            unit: "g",
            quantity: 50,
            kcal: null,
            carbs: null,
            fat: null,
            fibre: null,
            protein: 80,
          },
        ],
      },
    },
  ];
  const protein = () => report(records, [], {}, end).now.protein.value;
  assert.equal(protein(), null);
  (records[0] as Rec<"checkin">).body.foodComplete = true;
  assert.equal(protein(), 100);
  (records[2] as Rec<"food">).body.items[0].protein = 0;
  assert.equal(protein(), 0);
  (records[2] as Rec<"food">).body.items[0].protein = null;
  assert.equal(protein(), null);
});
test("A planned reduction isn't a loss, and a year of check-ins remains bounded", () => {
  const records = Array.from({ length: 365 }, (_, i) =>
    check(shift(end, -i), 78 + i / 100),
  );
  const r = report(records, [], { [end]: "Recovery" }, end);
  assert.equal(r.weeks.length, 8);
  assert.equal(r.now.weight.rows.length, 3);
  assert.equal(r.recovery, 1);
  assert.equal(compareWeeks(r, "weight", 70), "Improved");
  assert.equal(fraction(80, 80, 80), null);
});
