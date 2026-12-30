import { test } from "node:test";
import assert from "node:assert/strict";
import { block } from "../fixtures/plan.ts";
import { planOf } from "../fixtures/replaced.ts";
import { completedTraining } from "../../web/features/health/completedTraining.ts";

test("completed blocks are visible without turning them into ride or set logs", () => {
  const today = "2026-03-18";
  const done = (name: string, date = today) =>
    block(name, name, date, "09:00", { status: "Done" });
  const strength = done("Upper body");
  const plan = planOf("plan", strength, "Gym", ["Row"]);
  const items = [
    strength,
    done("Gym"),
    done("Bike ride"),
    done("Rehab"),
    done("Gym Monday", "2026-03-16"),
    done("Gym prior", "2026-03-15"),
    done("Cycling last Sunday", "2026-03-15"),
    done("Cycling ahead", "2026-03-19"),
    { ...done("Ride"), removed: today },
    block("x", "Gym", today, "10:00"),
  ];
  const completed = completedTraining(items, [plan], today);
  assert.deepEqual(
    completed.gym.map((i) => i.id),
    ["Upper body", "Gym", "Gym Monday"],
  );
  assert.deepEqual([...completed.rideDays].sort(), ["2026-03-15", today]);
  assert.deepEqual(
    completed.rides.map((i) => i.id),
    ["Bike ride"],
  );
});
