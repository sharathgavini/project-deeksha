import type { Data, Item } from "../../src/contracts/plan.ts";
import { routine } from "../../web/features/planner/schedule.ts";

// Monday to Sunday, planned from the Saturday before.
export const from = "2026-12-21",
  to = "2026-12-28",
  today = "2026-12-26";
export const block: Item = {
  id: "5f0c2a9e-office",
  title: "Office",
  area: "Planner",
  date: from,
  time: "10:30",
  status: "Done",
  note: "Finished the review",
  kind: "block",
  timing: { minutes: 420 },
};
export const last = (): Data => {
  const monday = routine(from, "Minimum").map((i) => ({
    ...i,
    status: "Done" as const,
    note: "Felt good",
  }));
  return {
    items: [
      ...monday,
      ...routine("2026-12-22", "Normal"),
      block,
      { ...block, id: "task", kind: undefined, title: "Pay bill" },
      { ...block, id: "goal", kind: "goal", title: "Ride 100 km" },
    ],
    modes: { [from]: "Minimum", "2026-12-29": "Recovery" },
  };
};
export const find = (items: Item[], id: string) =>
  items.find((i) => i.id === id)!;
