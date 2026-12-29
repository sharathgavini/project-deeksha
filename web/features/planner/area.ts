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
