import type { Bodies, Rec } from "../../../src/contracts/records.ts";
import type { Target } from "../../../src/contracts/exercises.ts";
import type { PlanStep } from "../../../src/contracts/routines.ts";
import { day } from "../../shared/dates.ts";
import { plural } from "../../shared/plural.ts";
import { active, children } from "../../shared/records.ts";
import { plannedSets, type Planned } from "../health/sessions.ts";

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
// 3 × 10 reps · 20 kg · rest 60 s
export function targetText({ sets, reps, seconds, rest, load, unit }: Target) {
  const work = [
    reps !== null && plural(reps, "rep"),
    seconds !== null && (reps === null ? "" : "hold ") + seconds + " s",
  ]
    .filter(Boolean)
    .join(", ");
  return [
    sets === null ? work : work ? `${sets} × ${work}` : plural(sets, "set"),
    load !== null && `${load} ${unit}`,
    rest !== null && `rest ${rest} s`,
  ]
    .filter(Boolean)
    .join(" · ");
}
export function plannedOf({ target, amount }: PlanStep): Planned | null {
  if (!target) return plannedSets(amount);
  const { sets, reps, seconds, load, unit } = target;
  return [sets, reps, seconds, load].every((v) => v === null)
    ? null
    : { sets: sets ?? 1, reps, seconds, load, unit };
}
export const size = (s: PlanStep) =>
  [
    s.target && targetText(s.target),
    s.amount,
    s.minutes && s.minutes + " min",
    s.equipment,
  ]
    .filter(Boolean)
    .join(" · ");
