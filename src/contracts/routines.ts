// The exercise library, routines, and the dated plan and progress of a block.
import {
  type Check,
  type Checks,
  withOptional,
  named,
  long,
  orBlank,
  web,
  line,
  orNull,
  minutes,
  oneOf,
  shape,
  listOf,
  listOrNone,
  id,
  entry,
  day,
} from "./checks.ts";
import {
  type BodyArea,
  type Demo,
  type Category,
  type SetLog,
  type Target,
  bodyAreas,
  categories,
  demo,
  setLog,
  rating,
  target,
} from "./exercises.ts";
import { areas } from "./plan.ts";

export const progressStates = [
  "Pending",
  "Partial",
  "Done",
  "Skipped",
] as const;
export type PlanStep = {
  key: string;
  item: string;
  title: string;
  amount: string;
  minutes: number | null;
  instructions: string;
  link: string;
  demo?: Demo;
  category?: Category | "";
  bodyArea?: BodyArea;
  equipment?: string;
  target?: Target;
};
const stepKey: Check = (v) => typeof v === "string" && /^\d{1,2}$/.test(v);

export type RoutineBodies = {
  library: {
    title: string;
    instructions: string;
    link: string;
    amount: string;
    minutes: number | null;
    // Gym or Rehab, or blank when it is not an exercise, and what shows how to
    // do it. Neither is set until someone answers.
    category?: Category | "";
    demo?: Demo;
    bodyArea?: BodyArea;
    equipment?: string;
  };
  routine: {
    title: string;
    area: string;
    objective: string;
    steps: {
      item: string;
      amount: string;
      minutes: number | null;
      target?: Target;
      // Only when they differ from those of the library item.
      instructions?: string;
    }[];
  };
  // The dated workout of one agenda block: a copy of a routine, or one made in
  // the block, which has no parent and can still be without steps. Later edits
  // to a routine or its library items never reach it.
  plan: {
    entry: string;
    day: string;
    title: string;
    objective: string;
    steps: PlanStep[];
    // Chosen by the person. Without it the title of the block tells.
    category?: Category;
  };
  progress: {
    step: string;
    state: (typeof progressStates)[number];
    actual: string;
    note: string;
    day: string;
    // What was performed, apart from the planned amount in the step.
    sets?: SetLog[];
    // 0 to 10. Null means it was not rated.
    discomfort?: number | null;
  };
};
export const routineChecks: Checks<RoutineBodies> = {
  library: withOptional<RoutineBodies["library"]>(
    {
      title: named,
      instructions: long,
      link: orBlank(web),
      amount: line,
      minutes: orNull(minutes),
    },
    {
      category: orBlank(oneOf(categories)),
      demo,
      bodyArea: oneOf(bodyAreas),
      equipment: line,
    },
  ),
  routine: shape<RoutineBodies["routine"]>({
    title: named,
    area: oneOf(areas),
    objective: long,
    steps: listOf(
      withOptional<RoutineBodies["routine"]["steps"][number]>(
        { item: id, amount: line, minutes: orNull(minutes) },
        { target, instructions: long },
      ),
    ),
  }),
  plan: (v) =>
    withOptional<RoutineBodies["plan"]>(
      {
        entry,
        day: orBlank(day),
        title: named,
        objective: long,
        steps: listOrNone(
          withOptional<PlanStep>(
            {
              key: stepKey,
              item: id,
              title: named,
              amount: line,
              minutes: orNull(minutes),
              instructions: long,
              link: orBlank(web),
            },
            {
              demo,
              category: orBlank(oneOf(categories)),
              bodyArea: oneOf(bodyAreas),
              equipment: line,
              target,
            },
          ),
        ),
      },
      { category: oneOf(categories) },
    )(v) &&
    new Set(v.steps.map((s: PlanStep) => s.key)).size === v.steps.length,
  progress: withOptional<RoutineBodies["progress"]>(
    {
      step: stepKey,
      state: oneOf(progressStates),
      actual: line,
      note: long,
      day,
    },
    {
      sets: (v) => Array.isArray(v) && v.length <= 30 && v.every(setLog),
      discomfort: rating,
    },
  ),
};
