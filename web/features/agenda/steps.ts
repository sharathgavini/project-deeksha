import type { Bodies, Rec } from "../../../src/contracts/records.ts";
import type { PlanStep } from "../../../src/contracts/routines.ts";
import { day } from "../../shared/dates.ts";
import { children } from "../../shared/records.ts";

export const logOf = (records: Rec[], plan: Rec<"plan">, key: string) =>
  children(records, "progress", plan.id).find((r) => r.body.step === key);
export const progress = (
  plan: Rec<"plan">,
  step: string,
  body: Partial<Bodies["progress"]>,
): Rec<"progress"> => ({
  kind: "progress",
  id: plan.id + "-" + step,
  parent: plan.id,
  archived: false,
  body: { step, state: "Pending", actual: "", note: "", day: day(), ...body },
});
export const size = (s: PlanStep) =>
  [s.amount, s.minutes && s.minutes + " min", s.equipment]
    .filter(Boolean)
    .join(" · ");
