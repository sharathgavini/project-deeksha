// Check-ins, reflections and targets on the Progress screen.
import {
  type Checks,
  shape,
  withOptional,
  day,
  orNull,
  above,
  upTo,
  oneOf,
  line,
  long,
  orBlank,
  id,
} from "./checks.ts";

export const measures = [
  "weight",
  "cycling",
  "strength",
  "rehab",
  "protein",
  "sleep",
  "learning",
  "career",
  "focus",
  "creative",
  "life",
] as const;
export type Measure = (typeof measures)[number];

export const sites = ["waist", "hip", "chest", "arm", "thigh"] as const;
export type Tape = { unit: "cm" | "in" } & Record<
  (typeof sites)[number],
  number | null
>;
export type ProgressBodies = {
  checkin: {
    day: string;
    kg: number | null;
    tape?: Tape;
    life: number | null;
    foodComplete: boolean;
    dayType: string;
  };
  reflection: { day: string; note: string };
  milestone: {
    metric: Measure;
    start: number;
    target: number;
    from: string;
    due: string;
    exercise: string;
  };
};
export const progressChecks: Checks<ProgressBodies> = {
  checkin: withOptional<ProgressBodies["checkin"]>(
    {
      day,
      kg: orNull(above(1000)),
      life: orNull(upTo(100)),
      foodComplete: oneOf([true, false]),
      dayType: line,
    },
    {
      tape: shape<Tape>({
        unit: oneOf(["cm", "in"]),
        waist: orNull(above(500)),
        hip: orNull(above(500)),
        chest: orNull(above(500)),
        arm: orNull(above(500)),
        thigh: orNull(above(500)),
      }),
    },
  ),
  reflection: shape<ProgressBodies["reflection"]>({ day, note: long }),
  milestone: (v) =>
    shape<ProgressBodies["milestone"]>({
      metric: oneOf(measures),
      start: upTo(100000),
      target: upTo(100000),
      from: day,
      due: day,
      exercise: orBlank(id),
    })(v) &&
    v.start !== v.target &&
    v.from <= v.due &&
    (!["life", "protein", "learning", "rehab"].includes(v.metric) ||
      Math.max(v.start, v.target) <= 100),
};
