import { test } from "node:test";
import assert from "node:assert/strict";
import { block } from "../fixtures/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { lifted, logsOf, planOf } from "../fixtures/replaced.ts";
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

test("a finished block is logged only by its own log or a ride of its day", () => {
  const today = "2026-03-18";
  const done = (id: string, title: string, date: string) =>
    block(id, title, date, "09:00", { status: "Done" });
  const ride = (id: string, day: string, entry = "") =>
    ({
      ...{ kind: "ride", id, parent: null, archived: false },
      body: { day, entry, km: 20, minutes: 60 },
    }) as unknown as Rec;
  const lift = done("lift", "Gym", today);
  const plan = planOf("plan", lift, "Gym", ["Row"]);
  const items = [
    done("wed", "Cycling", today),
    done("tue", "Cycling", "2026-03-17"),
    done("mon", "Cycling", "2026-03-16"),
    done("mon2", "Evening ride", "2026-03-16"),
    lift,
    done("lift2", "Gym", "2026-03-17"),
  ];
  const unlogged = (...records: Rec[]) => {
    const found = completedTraining(items, records, today);
    return [found.unloggedRides, found.unloggedGym].map((l) =>
      l.map((i) => i.id),
    );
  };
  assert.deepEqual(unlogged(), [
    ["wed", "tue", "mon", "mon2"],
    ["lift", "lift2"],
  ]);
  // A ride on Monday is no log of Wednesday, and one ride is no log of two.
  assert.deepEqual(
    unlogged(
      ride("a", "2026-03-16"),
      ride("b", "2026-03-18", "tue"),
      plan,
      ...logsOf(plan, today, [{ sets: lifted(40) }]),
    ),
    [["wed", "mon2"], ["lift2"]],
  );
});
