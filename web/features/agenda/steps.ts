import type { Bodies, Rec } from "../../../src/contracts/records.ts";
import type { PlanStep } from "../../../src/contracts/routines.ts";
import { day } from "../../shared/dates.ts";
import { active, children } from "../../shared/records.ts";

export const logOf = (records: Rec[], plan: Rec<"plan">, key: string) =>
  children(records, "progress", plan.id).find(
    (r) => active(r) && r.body.step === key,
  );
// The day a step belongs to. Once logged, only editing the date changes it. A
// first log goes to the day of its block, or to today while that is to come.
export const logDay = (
  log: Pick<Bodies["progress"], "day"> | undefined,
  blockDay: string,
  today = day(),
) => log?.day ?? (blockDay && blockDay < today ? blockDay : today);
export const progress = (
  plan: Rec<"plan">,
  step: string,
  body: Partial<Bodies["progress"]> & { day: string },
): Rec<"progress"> => ({
  kind: "progress",
  id: plan.id + "-" + step,
  parent: plan.id,
  archived: false,
  body: { step, state: "Pending", actual: "", note: "", ...body },
});
export const size = (s: PlanStep) =>
  [s.amount, s.minutes && s.minutes + " min", s.equipment]
    .filter(Boolean)
    .join(" · ");
