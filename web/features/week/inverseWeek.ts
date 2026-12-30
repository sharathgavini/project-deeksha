import type { Item } from "../../../src/contracts/plan.ts";
import type { Rec } from "../../../src/contracts/records.ts";

// Week drafts only create links. Their sources and exercise history stay put.
export function inverseWeek(
  previous: Item[],
  submitted: Item[],
  links: Rec[],
  today: string,
) {
  const before = new Map(previous.map((item) => [item.id, item]));
  return {
    items: submitted.map(
      (item) => before.get(item.id) ?? { ...item, removed: today },
    ),
    records: links.map((record) => ({ ...record, archived: true })),
  };
}
