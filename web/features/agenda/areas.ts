// The body areas of a Rehab routine, and how long its exercises take.
import { bodyAreas, type BodyArea } from "../../../src/contracts/exercises.ts";
import type { PlanStep } from "../../../src/contracts/routines.ts";

export type Area = BodyArea | "Other";
export const areaOf = (step: { bodyArea?: BodyArea }): Area =>
  step.bodyArea ?? "Other";

// The areas to choose from, with the number of exercises in each. None for a
// Gym routine, nor where there is nothing to choose between.
export function areasOf(steps: PlanStep[]): [Area, number][] {
  const kinds = steps.map((s) => s.category);
  if (!kinds.includes("Rehab") || kinds.includes("Gym")) return [];
  const all = [...bodyAreas, "Other" as const].flatMap((area) => {
    const count = steps.filter((s) => areaOf(s) === area).length;
    return count ? [[area, count] as [Area, number]] : [];
  });
  return all.filter(([area]) => area !== "Other").length < 2 ? [] : all;
}

// 3 × 10, 3 × 20 s and 3 × 10 × 5 s, with anything written around them.
function typed(amount: string) {
  const number = (pattern: RegExp) =>
    Number(amount.match(pattern)?.[1]) || null;
  return {
    sets: number(/(\d+)\s*[×x*]/i) ?? number(/(\d+)\s*sets?\b/i),
    reps:
      number(/[×x*]\s*(\d+)\b(?!\s*s(ecs?|econds?)?\b)/i) ??
      number(/(\d+)\s*reps?\b/i),
    seconds: number(/(\d+)\s*s(?:ecs?|econds?)?\b/i),
  };
}
// Sets × reps × the hold, or 3 seconds, and 3 more. Twice that for each side,
// and 20 seconds to change over.
export function secondsOf({ target, amount, minutes }: PlanStep) {
  const { sets, reps, seconds } = target ?? typed(amount);
  // Ten minutes of something has no repetitions to count.
  if (minutes && !sets && !reps && !seconds) return minutes * 60;
  const work = (sets ?? 1) * (reps ?? 1) * ((seconds ?? 3) + 3);
  return work * (/\beach side\b/i.test(amount) ? 2 : 1) + 20;
}
export const minutesOf = (steps: PlanStep[]) =>
  Math.max(1, Math.round(steps.reduce((sum, s) => sum + secondsOf(s), 0) / 60));
