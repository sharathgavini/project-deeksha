import type { Category } from "../../../src/contracts/exercises.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import type { Item } from "../../../src/contracts/plan.ts";

// A new Planner entry can still have its default area. Only use a clear
// activity prefix in that case. Never change the stored area or past links.
export function blockArea(item: Item) {
  if (item.area !== "Planner") return item.area;
  const title = item.title.trim();
  if (/^(study|revise|revision|recall)\b/i.test(title)) return "Learn";
  if (/^(gym|rehab\w*|cycling|bike|ride|long ride)\b/i.test(title))
    return "Health";
  if (/^(interview|prepare|prep)\b/i.test(title)) return "Career";
  return item.area;
}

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

// A chosen type goes before the title of the block.
export function workoutKind(item: Item, plan?: Rec<"plan">): Category | "" {
  if (plan?.body.category) return plan.body.category;
  const named = trainingDay(item);
  if (named) return named;
  const kinds = new Set(
    plan?.body.steps.map((s) => s.category).filter((kind) => !!kind),
  );
  return kinds.size === 1 ? ([...kinds][0] as Category) : "";
}
