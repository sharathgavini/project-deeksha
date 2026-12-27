import type { Category } from "../../../src/contracts/exercises.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import { monday } from "../../shared/dates.ts";
import { between, sleepAverage, total } from "./averages.ts";
import { ftpOn } from "./rideFigures.ts";
import { history, sessionKey } from "./sessions.ts";

export const goalUnit = {
  "Ride distance": "km a week",
  "Ride time": "min a week",
  Rides: "rides a week",
  "Gym sessions": "sessions a week",
  "Rehab sessions": "sessions a week",
  Sleep: "min a night",
  FTP: "W",
} as const;
// This week from Monday or from the day the goal starts, or the FTP in force.
// `missing` counts rides that lack the figure the goal needs. A goal that has
// not started has no progress.
export function goalProgress(
  { body: goal }: Rec<"goal">,
  records: Rec[],
  today: string,
) {
  if (goal.from > today) return { actual: null, missing: 0, reached: false };
  const start = [monday(today), goal.from].sort()[1];
  const rides = between(records, "ride", start, today);
  // A plan logged over two days is one session, on the first of them.
  const sessions = (category: Category) => {
    const keys = new Map<string, string>();
    for (const { category: own, plan, log } of history(records))
      if (own === category && log.body.day >= start && log.body.day <= today)
        keys.set(plan.id, sessionKey(plan, log));
    return new Set(keys.values()).size || null;
  };
  const figure = (key: "km" | "minutes") => ({
    actual: total(rides.map((r) => r[key])),
    missing: rides.filter((r) => r[key] === null).length,
  });
  const { actual, missing } = {
    "Ride distance": () => figure("km"),
    "Ride time": () => figure("minutes"),
    Rides: () => ({ actual: rides.length || null, missing: 0 }),
    "Gym sessions": () => ({ actual: sessions("Gym"), missing: 0 }),
    "Rehab sessions": () => ({ actual: sessions("Rehab"), missing: 0 }),
    Sleep: () => ({
      actual: sleepAverage(records, today, start).minutes,
      missing: 0,
    }),
    FTP: () => ({ actual: ftpOn(records, today), missing: 0 }),
  }[goal.metric]();
  return { actual, missing, reached: actual !== null && actual >= goal.value };
}
