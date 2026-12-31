// Topics, practice and the agenda blocks they are studied in.
import {
  type Check,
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
  // `material` is there when the block was planned in Learn: the questions,
  // exercises or resources of that session.
  study: { entry: string; material?: string };
  // Sessions in the order of the plan, by the ID of their entries. `away` holds
  // the ones that archiving the plan took out, for restoring it.
  studyPlan: { title: string; sessions: string[]; away: string[] };
};
export const maxSessions = 200;
const sessions: Check = (v) =>
  Array.isArray(v) &&
  v.length <= maxSessions &&
  v.every(entry) &&
  new Set(v).size === v.length;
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
  study: withOptional<LearnBodies["study"]>({ entry }, { material: long }),
  studyPlan: (v) =>
    shape<LearnBodies["studyPlan"]>({ title: named, sessions, away: sessions })(
      v,
    ) && v.away.every((id: string) => v.sessions.includes(id)),
};
