import type { Category } from "../../src/contracts/exercises.ts";
import type { Item } from "../../src/contracts/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";
import type { RoutineBodies } from "../../src/contracts/routines.ts";
import { block } from "./plan.ts";
import { stepLog } from "./strength.ts";

// The plan of one block. An exercise is its own library item, so two plans
// that name the same one share it. An archived plan was replaced.
export const planOf = (
  id: string,
  { id: entry, date: day }: Pick<Item, "id" | "date">,
  category: Category,
  exercises: string[],
  archived = false,
): Rec<"plan"> => ({
  kind: "plan",
  id,
  parent: "routine",
  archived,
  body: {
    entry,
    day,
    title: id,
    objective: "",
    steps: exercises.map((title, i) => ({
      key: String(i + 1),
      item: title,
      title,
      amount: "",
      minutes: null,
      instructions: "",
      link: "",
      demo: "",
      category,
    })),
  },
});
export const lifted = (load: number) => [
  { reps: 8, load, unit: "kg" as const, seconds: null },
];
// One log for each step in order. Null leaves a step without one.
export const logsOf = (
  plan: Rec<"plan">,
  day: string,
  logs: (Partial<RoutineBodies["progress"]> | null)[],
): Rec[] =>
  logs.flatMap((log, i) =>
    log
      ? [stepLog(plan.id, String(i + 1), day, { state: "Done", ...log })]
      : [],
  );
export const session = (id: string, day: string) =>
  block(id, "Session " + id, day, "18:00");
