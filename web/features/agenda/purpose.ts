import type { Item } from "../../../src/contracts/plan.ts";
import { blockArea, ridden, trainingDay } from "../planner/area.ts";

export { blockArea, ridden, trainingDay };

// The same rules apply to a manual attachment and a copied week.
export function fits(
  item: Item,
  area: string,
  kinds: ReadonlyArray<string | undefined>,
  // Gym or Rehab when the person chose it, whatever the title says.
  day: string = trainingDay(item),
) {
  if (ridden(item) || area !== blockArea(item)) return false;
  return kinds.every(
    (kind) => !kind || (area === "Health" && (!day || kind === day)),
  );
}
