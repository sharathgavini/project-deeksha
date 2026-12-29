import type { Item } from "../../../src/contracts/plan.ts";
import { blockArea } from "../planner/area.ts";

export { blockArea };
export const ridden = (item: Item) =>
  blockArea(item) === "Health" &&
  /\b(rid(e|es|ing)|cycl\w*|bike)\b/i.test(item.title);

export function trainingDay(item: Item) {
  if (blockArea(item) !== "Health" || ridden(item)) return "";
  return /\brehab\w*/i.test(item.title)
    ? "Rehab"
    : /\bgym\b/i.test(item.title)
      ? "Gym"
      : "";
}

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
