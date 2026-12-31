import type { Item } from "../../../src/contracts/plan.ts";
import { shift } from "../../shared/dates.ts";
import { newId } from "../../shared/newId.ts";

export const frequencies = ["Once", "Weekly", "Monthly", "Yearly"] as const;
export type Frequency = (typeof frequencies)[number];

// Always advance from the original date. A February clamp must not turn
// every later payment on the 31st into one on the 28th.
function occurrence(start: string, frequency: Frequency, offset: number) {
  if (frequency === "Weekly") return shift(start, 7 * offset);
  const date = new Date(start);
  const anchor = date.getUTCDate();
  date.setUTCMonth(
    date.getUTCMonth() + offset * (frequency === "Yearly" ? 12 : 1) + 1,
    0,
  );
  date.setUTCDate(Math.min(date.getUTCDate(), anchor));
  return date.toISOString().slice(0, 10);
}

export function repeatTask(
  task: Item,
  frequency: Frequency,
  count: number,
): Item[] {
  if (frequency === "Once" || task.kind || !task.date) return [task];
  return Array.from({ length: count }, (_, offset) => {
    if (!offset) return task;
    const copy: Item = {
      ...task,
      id: newId("task"),
      status: "Pending",
      date: occurrence(task.date, frequency, offset),
    };
    if (task.timing) {
      const { actual, focused, ...planned } = task.timing;
      copy.timing = planned;
    }
    return copy;
  });
}
