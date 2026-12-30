import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { monday, shift } from "../../shared/dates.ts";
import { active, children } from "../../shared/records.ts";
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
  return { gym, rides, rideDays };
}
