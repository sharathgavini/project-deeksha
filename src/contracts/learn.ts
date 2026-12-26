// Topics, practice and the agenda blocks they are studied in.
import {
  type Checks,
  withOptional,
  named,
  long,
  orBlank,
  day,
  orNull,
  minutes,
  oneOf,
  line,
  web,
  clock,
  shape,
  entry,
} from "./checks.ts";

export const directions = ["Cue to term", "Term to cue"] as const;

export type LearnBodies = {
  topic: {
    subject: string;
    title: string;
    cue: string;
    answer?: string;
    exercise?: string;
    learned: string;
    minutes: number | null;
    confidence: number | null;
    notebook: string;
    link: string;
    mistakes: string;
  };
  log: {
    time?: string;
    type: "Attempt" | "Recall";
    day: string;
    passed: boolean;
    independent: boolean;
    direction: (typeof directions)[number] | "";
    minutes: number | null;
    note: string;
  };
  // Links from an agenda block to a topic or an interview round.
  study: { entry: string };
};
export const learnChecks: Checks<LearnBodies> = {
  topic: withOptional<LearnBodies["topic"]>(
    {
      subject: named,
      title: named,
      cue: long,
      learned: orBlank(day),
      minutes: orNull(minutes),
      confidence: orNull(oneOf([1, 2, 3, 4, 5])),
      notebook: line,
      link: orBlank(web),
      mistakes: long,
    },
    { answer: long, exercise: long },
  ),
  log: withOptional<LearnBodies["log"]>(
    {
      type: oneOf(["Attempt", "Recall"]),
      day,
      passed: oneOf([true, false]),
      independent: oneOf([true, false]),
      direction: oneOf([...directions, ""]),
      minutes: orNull(minutes),
      note: long,
    },
    { time: clock },
  ),
  study: shape<LearnBodies["study"]>({ entry }),
};
