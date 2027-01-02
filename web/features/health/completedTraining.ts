import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { monday, shift } from "../../shared/dates.ts";
import { active, children } from "../../shared/records.ts";
import { sessionsOf } from "./sessions.ts";
import { ridden, workoutKind } from "../planner/area.ts";

// Completion is evidence of a finished block only. Keep it separate from
// measured rides, sets, goals and Progress so the same session never adds twice.
export function completedTraining(
  items: Item[],
  records: Rec[],
  today: string,
) {
  const plans = new Map(
    children(records, "plan")
      .filter(active)
      .map((p) => [p.body.entry, p]),
  );
  const start = monday(today);
  const lastSeven = shift(today, -6);
  const rideDays = new Set<string>();
  const gym: Item[] = [];
  const rides: Item[] = [];
  for (const item of items) {
    if (
      item.removed ||
      item.status !== "Done" ||
      item.kind === "goal" ||
      item.date < lastSeven ||
      item.date > today
    )
      continue;
    const category = workoutKind(item, plans.get(item.id));
    if (category === "Gym" && item.date >= start) gym.push(item);
    else if (!category && ridden(item)) {
      rideDays.add(item.date);
      if (item.date >= start) rides.push(item);
    }
  }
  // A ride that names its block is the log of that one. Any other ride is the
  // log of one block of its day.
  const logged = new Set<string>();
  const free = new Map<string, number>();
  for (const { body } of children(records, "ride").filter(active))
    if (body.entry) logged.add(body.entry);
    else free.set(body.day, (free.get(body.day) ?? 0) + 1);
  const unloggedRides = rides.filter(({ id, date }) => {
    if (logged.has(id)) return false;
    const left = free.get(date) ?? 0;
    free.set(date, left - 1);
    return left <= 0;
  });
  const trained = new Set(
    sessionsOf(records, items, "Gym")
      .filter((s) => s.worked.length)
      .map((s) => s.entry),
  );
  const unloggedGym = gym.filter((i) => !trained.has(i.id));
  return { gym, rides, rideDays, unloggedRides, unloggedGym };
}
