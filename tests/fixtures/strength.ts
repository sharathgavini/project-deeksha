import type { Rec } from "../../src/contracts/records.ts";
import type { RoutineBodies } from "../../src/contracts/routines.ts";
import { planFrom } from "../../web/features/agenda/routines.ts";
import { shift } from "../../web/shared/dates.ts";
import { block } from "./plan.ts";

export const set = { reps: 8, load: 40, unit: "kg", seconds: null } as const;

const record = <K extends "library" | "routine" | "progress">(
  kind: K,
  id: string,
  body: RoutineBodies[K],
  parent: string | null = null,
) => ({ kind, id, parent, archived: false, body }) as Rec<K>;
const exercise = (
  id: string,
  title: string,
  more: Partial<RoutineBodies["library"]>,
) =>
  record("library", id, {
    title,
    instructions: "Slow and controlled.",
    link: "",
    amount: "3 × 8",
    minutes: null,
    category: "Gym",
    demo: "",
    equipment: "Dumbbells",
    ...more,
  });
export const stepLog = (
  plan: string,
  step: string,
  day: string,
  more: Partial<RoutineBodies["progress"]>,
) =>
  record(
    "progress",
    plan + "-" + step,
    { step, state: "Partial", actual: "", note: "", day, ...more },
    plan,
  );

// The same three exercises yesterday, partly logged, and today. The second one
// is shown with an uploaded file, the third with nothing.
export function strengthSessions(today: string, file: string) {
  const yesterday = shift(today, -1);
  const items = [
    block("before", "Strength", yesterday, "00:01"),
    block("now", "Strength", today, "00:01"),
    block("ride", "Evening ride", today, "23:00"),
  ];
  const library = [
    exercise("press", "Floor press", { demo: "move:benchPress" }),
    exercise("hold", "Knee hold", {
      category: "Rehab",
      amount: "2 × 20 s",
      demo: `file:${file}`,
    }),
    exercise("circles", "Wrist circles", { category: "Rehab" }),
  ];
  const routine = record("routine", "strength", {
    title: "Strength and rehab",
    area: "Health",
    objective: "",
    steps: library.map(({ id }) => ({ item: id, amount: "", minutes: null })),
  });
  const plan = (at: number, id: string) => ({
    ...planFrom(routine, library, items[at]),
    id,
  });
  const records: Rec[] = [
    ...library,
    routine,
    plan(0, "plan-before"),
    plan(1, "plan-now"),
    stepLog("plan-before", "1", yesterday, {
      sets: [set, set, { ...set, reps: 6 }],
      discomfort: null,
    }),
    stepLog("plan-before", "3", yesterday, {}),
  ];
  return { items, records };
}
