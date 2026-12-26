// Rides, goals, sleep and symptoms.
import {
  day,
  orNull,
  upTo,
  minutes,
  whole,
  long,
  type Check,
  type Checks,
  shape,
  orBlank,
  clock,
  entry,
  oneOf,
  named,
} from "./checks.ts";
import { rating } from "./exercises.ts";

// Weekly, except Sleep, which is a nightly average, and FTP.
export const goalMetrics = [
  "Ride distance",
  "Ride time",
  "Rides",
  "Gym sessions",
  "Rehab sessions",
  "Sleep",
  "FTP",
] as const;
export const symptomTypes = [
  "Pain",
  "Stiffness",
  "Swelling",
  "Weakness",
  "Numbness",
  "Instability",
  "Other",
] as const;
export const symptomTimes = [
  "At rest",
  "During exercise",
  "After exercise",
  "Next day",
] as const;
const riding = {
  day,
  km: orNull(upTo(2000)),
  minutes: orNull(minutes),
  power: orNull(whole(0, 2500)),
  note: long,
};
const measured: Check = (v) =>
  [v.km, v.minutes, v.power].some((part) => part !== null);

export type HealthBodies = {
  // Distance in km, time in minutes and average power in watts.
  ride: {
    day: string;
    time: string;
    km: number | null;
    minutes: number | null;
    power: number | null;
    // The agenda block it was ridden for, or blank.
    entry: string;
    note: string;
  };
  // What a block aims for. The ride itself is recorded separately.
  rideTarget: {
    entry: string;
    day: string;
    km: number | null;
    minutes: number | null;
    power: number | null;
    note: string;
  };
  ftp: { day: string; watts: number; note: string };
  goal: {
    metric: (typeof goalMetrics)[number];
    value: number;
    from: string;
    due: string;
    note: string;
  };
  // Filed under the day it ended.
  sleep: {
    day: string;
    minutes: number;
    bed: string;
    wake: string;
    quality: number | null;
    note: string;
  };
  symptom: {
    day: string;
    time: string;
    area: string;
    type: (typeof symptomTypes)[number];
    severity: number | null;
    when: (typeof symptomTimes)[number] | "";
    entry: string;
    note: string;
  };
};
export const healthChecks: Checks<HealthBodies> = {
  ride: (v) =>
    shape<HealthBodies["ride"]>({
      ...riding,
      time: orBlank(clock),
      entry: orBlank(entry),
    })(v) && measured(v),
  rideTarget: (v) =>
    shape<HealthBodies["rideTarget"]>({ ...riding, entry })(v) && measured(v),
  ftp: shape<HealthBodies["ftp"]>({ day, watts: whole(1, 2500), note: long }),
  goal: shape<HealthBodies["goal"]>({
    metric: oneOf(goalMetrics),
    value: (v) => upTo(100000)(v) && v > 0,
    from: day,
    due: orBlank(day),
    note: long,
  }),
  sleep: shape<HealthBodies["sleep"]>({
    day,
    minutes: whole(0, 1440),
    bed: orBlank(clock),
    wake: orBlank(clock),
    quality: orNull(whole(1, 5)),
    note: long,
  }),
  symptom: shape<HealthBodies["symptom"]>({
    day,
    time: orBlank(clock),
    area: named,
    type: oneOf(symptomTypes),
    severity: rating,
    when: orBlank(oneOf(symptomTimes)),
    entry: orBlank(entry),
    note: long,
  }),
};
