// Records shared by the server, the import preview and the UI.
import { areas } from "./planTypes.ts";
export const stages = [
  "Shortlisted",
  "Referral",
  "Applied",
  "Screening",
  "Assessment",
  "Interviewing",
  "Offer",
  "Accepted",
  "Rejected",
  "Withdrawn",
  "Hold",
] as const;
export const channels = ["Direct", "Referral", "Recruiter", "Other"] as const;
export const outcomes = ["Scheduled", "Passed", "Failed", "Cancelled"] as const;
// The movements an exercise can demonstrate, drawn in web/moves.ts.
export const moves = [
  "squat",
  "deadlift",
  "lunge",
  "stepUp",
  "legPress",
  "legExtension",
  "legCurl",
  "hipThrust",
  "benchPress",
  "pushUp",
  "overheadPress",
  "pulldown",
  "pullUp",
  "dip",
  "row",
  "bentRow",
  "facePull",
  "lateralRaise",
  "bicepsCurl",
  "tricepsExtension",
  "calfRaise",
  "carry",
  "cycle",
  "march",
  "plank",
  "sidePlank",
  "curlUp",
  "deadBug",
  "birdDog",
  "bridge",
  "clamshell",
  "sideLegRaise",
  "straightLegRaise",
  "heelSlide",
  "anklePump",
  "balance",
  "wallSit",
  "externalRotation",
  "shoulderFlexion",
  "hamstringStretch",
  "calfStretch",
  "hipFlexorStretch",
  "sitToStand",
  "kettlebellSwing",
  "mountainClimber",
  "jumpingJack",
  "run",
  "hangingLegRaise",
  "wallPushUp",
  "hipExtension",
  "donkeyKick",
  "kneeToChest",
  "superman",
  "pendulum",
  "quadStretch",
  "sideLyingLegRaise",
  "sideStep",
] as const;
export type Move = (typeof moves)[number];
export const categories = ["Gym", "Rehab"] as const;
export type Category = (typeof categories)[number];
// A confirmed demonstration: a built-in movement or an upload, by ID. Blank
// means the choice was to have none.
export type Demo = `move:${Move}` | `file:${string}` | "";
export type Media = { id: string; name: string; type: string };
// Which of two moments a repeated clock time means.
export const folds = ["First", "Second"] as const;
export type Fold = (typeof folds)[number];
export const directions = ["Cue to term", "Term to cue"] as const;

export const progressStates = [
  "Pending",
  "Partial",
  "Done",
  "Skipped",
] as const;

export const loadUnits = ["kg", "lb"] as const;
// One performed set. Null means it was not recorded, which is not zero.
export type SetLog = {
  reps: number | null;
  load: number | null;
  unit: (typeof loadUnits)[number];
  // How long a hold lasted.
  seconds: number | null;
};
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

export const nutrients = ["kcal", "protein", "carbs", "fat", "fibre"] as const;
export type Nutrient = (typeof nutrients)[number];
// Calories in kcal and the rest in grams, as entered. Null means unknown.
export type Nutrition = Record<Nutrient, number | null>;
export const slots = ["Breakfast", "Lunch", "Dinner", "Snack"] as const;
export const foodUnits = [
  "g",
  "kg",
  "ml",
  "L",
  "tsp",
  "tbsp",
  "cup",
  "piece",
  "slice",
  "serving",
] as const;
export const doseUnits = [
  "tablet",
  "capsule",
  "scoop",
  "drop",
  "g",
  "mg",
  "mcg",
  "IU",
  "ml",
] as const;
// An ingredient or a food. The nutrition is for the whole quantity given.
export type FoodItem = Nutrition & {
  name: string;
  quantity: number | null;
  unit: (typeof foodUnits)[number];
};
export type Eaten = FoodItem & {
  // What the recipe or plan had here.
  instead?: string;
  // Came from the recipe or plan, so another portion scales it. Without it the
  // amount was entered by hand and stays as entered.
  portioned?: true;
};
type Meal = {
  day: string;
  time: string;
  slot: (typeof slots)[number];
  title: string;
  portions: number;
  // For all the portions together. A copy, so later edits never reach it.
  items: Eaten[];
  note: string;
  // Where it started, kept even when none of that food is left. Absent only on
  // records saved before it was written down.
  origin?: "recipe" | "plan" | "typed";
  // The shared household meal this logs. Only a pointer for the owner, and the
  // food itself is copied, so the log outlives the household.
  dish?: string;
};

// Null means not given. It is never treated as zero.
export type Offer = {
  currency: string;
  base: number | null;
  bonus: number | null;
  equity: number | null;
  joining: number | null;
  benefits: string;
};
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
export type Bodies = {
  checkin: {
    day: string;
    kg: number | null;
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
  posting: {
    role: string;
    company: string;
    city: string;
    work: string;
    pay: string;
    source: string;
    provider: string;
    externalId: string;
    url: string;
    canonical: string;
    description: string;
    gaps: string;
    notes: string;
  };
  application: {
    channel: (typeof channels)[number];
    cv: string;
    referral: string;
    contact: string;
    step: string;
    followUp: string;
    offer: Offer | null;
  };
  stage: { stage: (typeof stages)[number]; day: string; note: string };
  round: {
    title: string;
    day: string;
    time: string;
    zone: string;
    fold?: Fold;
    minutes: number;
    link: string;
    interviewer: string;
    prep: string;
    outcome: (typeof outcomes)[number];
    questions: string;
    feedback: string;
    mistakes: string;
  };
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
    equipment?: string;
  };
  routine: {
    title: string;
    area: string;
    objective: string;
    steps: { item: string; amount: string; minutes: number | null }[];
  };
  // A dated copy of a routine for one agenda block. Later edits to the routine
  // or its library items never reach it.
  plan: {
    entry: string;
    day: string;
    title: string;
    objective: string;
    steps: PlanStep[];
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
  // The items make this many servings.
  recipe: {
    title: string;
    servings: number;
    prep: number | null;
    cook: number | null;
    items: FoodItem[];
    steps: string;
    diet: string;
    storage: string;
    link: string;
    clip: `file:${string}` | "";
  };
  // What is planned, and separately what was eaten. A plan can come from a
  // recipe and a log can come from a plan.
  meal: Meal & { steps: string };
  food: Meal;
  // Electrolytes in mg. A capsule on its own has no volume.
  drink: {
    day: string;
    time: string;
    title: string;
    ml: number | null;
    sodium: number | null;
    potassium: number | null;
    magnesium: number | null;
    note: string;
  };
  supplement: {
    day: string;
    time: string;
    title: string;
    quantity: number | null;
    unit: (typeof doseUnits)[number];
    note: string;
  };
  // Daily targets from a day on, with water in ml.
  intake: Nutrition & { from: string; water: number | null; note: string };
  // Links from an agenda block to a topic or an interview round.
  study: { entry: string };
  prep: { entry: string };
};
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
  equipment?: string;
};
export type Kind = keyof Bodies;
export type Rec<K extends Kind = Kind> = {
  [P in K]: {
    kind: P;
    id: string;
    parent: string | null;
    archived: boolean;
    body: Bodies[P];
  };
}[K];
export type Change = Rec;

export type Check = (v: any) => boolean;
export const text =
  (max: number): Check =>
  (v) =>
    typeof v === "string" && v.length <= max && !v.includes("\0");
export const named: Check = (v) => text(200)(v) && !!v.trim();
export const line = text(200);
export const long = text(20000);
export const oneOf =
  (list: readonly unknown[]): Check =>
  (v) =>
    list.includes(v);
export const day: Check = (v) =>
  typeof v === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  !isNaN(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
export const orBlank =
  (check: Check): Check =>
  (v) =>
    v === "" || check(v);
export const orNull =
  (check: Check): Check =>
  (v) =>
    v === null || check(v);
const minutes: Check = (v) => Number.isInteger(v) && v > 0 && v <= 1440;
const amount: Check = (v) => Number.isFinite(v) && v >= 0 && v <= 1e12;
const whole =
  (min: number, max: number): Check =>
  (v) =>
    Number.isInteger(v) && v >= min && v <= max;
export const upTo =
  (max: number): Check =>
  (v) =>
    Number.isFinite(v) && v >= 0 && v <= max;
export const clock: Check = (v) =>
  typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export const web: Check = (v) =>
  text(2000)(v) &&
  URL.canParse(v) &&
  ["http:", "https:"].includes(new URL(v).protocol);
const zone: Check = (v) => {
  try {
    return named(v) && !!new Intl.DateTimeFormat("en", { timeZone: v });
  } catch {
    return false;
  }
};
function offset(at: number, zone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(at)
      .map((p) => [p.type, Number(p.value)]),
  );
  return (
    Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    ) - at
  );
}
// Every moment a wall clock shows this time, earliest first. Usually one, but
// none when a daylight saving change skips it and two when the hour repeats.
export function instants(day: string, time: string, zone: string) {
  const wall = Date.parse(day + "T" + time + ":00Z");
  const offsets = [-86400000, 86400000].map((ms) => offset(wall + ms, zone));
  return [...new Set(offsets)]
    .map((ms) => wall - ms)
    .filter((at) => at + offset(at, zone) === wall)
    .sort((a, b) => a - b);
}
export function instant(day: string, time: string, zone: string, fold?: Fold) {
  const [first, second] = instants(day, time, zone);
  return fold === "Second" ? second : first;
}
// Rounds saved before clock changes were checked can name a skipped time, or a
// repeated one without saying which.
export function settled(
  b: Pick<Bodies["round"], "day" | "time" | "zone" | "fold">,
) {
  const count = instants(b.day, b.time, b.zone).length;
  return count === 2
    ? folds.some((f) => f === b.fold)
    : count === 1 && b.fold === undefined;
}
export const plain = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
export const shape =
  (fields: Record<string, Check>): Check =>
  (v) =>
    plain(v) &&
    Object.keys(v).length === Object.keys(fields).length &&
    Object.entries(fields).every(
      ([key, check]) => Object.hasOwn(v, key) && check(v[key]),
    );

export const id: Check = (v) =>
  typeof v === "string" && /^[A-Za-z0-9-]{1,64}$/.test(v);
const demo: Check = (v) =>
  typeof v === "string" &&
  (v === "" ||
    moves.some((m) => v === "move:" + m) ||
    /^file:[a-f0-9-]{36}$/.test(v));
// Fields that records saved earlier do not have.
export const withOptional =
  (fields: Record<string, Check>, optional: Record<string, Check>): Check =>
  (v) =>
    plain(v) &&
    shape({
      ...fields,
      ...Object.fromEntries(
        Object.entries(optional).filter(([key]) => Object.hasOwn(v, key)),
      ),
    })(v);
const stepKey: Check = (v) => typeof v === "string" && /^\d{1,2}$/.test(v);
const entry: Check = (v) => text(500)(v) && !!v.trim();
export const listOf =
  (check: Check): Check =>
  (v) =>
    Array.isArray(v) && v.length > 0 && v.length <= 50 && v.every(check);
const round = shape({
  title: named,
  day,
  time: clock,
  zone,
  minutes,
  link: orBlank(web),
  interviewer: line,
  prep: long,
  outcome: oneOf(outcomes),
  questions: long,
  feedback: long,
  mistakes: long,
});
const riding = {
  day,
  km: orNull(upTo(2000)),
  minutes: orNull(minutes),
  power: orNull(whole(0, 2500)),
  note: long,
};
const measured: Check = (v) =>
  [v.km, v.minutes, v.power].some((part) => part !== null);
const performed = shape({
  reps: orNull(whole(0, 1000)),
  load: orNull(upTo(2000)),
  unit: oneOf(loadUnits),
  seconds: orNull(whole(0, 86400)),
});
const setLog: Check = (v) =>
  performed(v) && [v.reps, v.load, v.seconds].some((part) => part !== null);
const rating = orNull(whole(0, 10));
export const above =
  (max: number): Check =>
  (v) =>
    upTo(max)(v) && v > 0;
const nutrition = Object.fromEntries(
  nutrients.map((n) => [n, orNull(upTo(100000))]),
);
export const foodItem = {
  name: named,
  quantity: orNull(above(100000)),
  unit: oneOf(foodUnits),
  ...nutrition,
};
const mealFields = {
  day,
  time: orBlank(clock),
  slot: oneOf(slots),
  title: named,
  portions: above(100),
  items: listOf(
    withOptional(foodItem, { instead: named, portioned: (v) => v === true }),
  ),
  note: long,
};
const some =
  (...keys: string[]): Check =>
  (v) =>
    keys.some((key) => v[key] !== null);
const bodies: Record<Kind, Check> = {
  checkin: shape({
    day,
    kg: orNull(above(1000)),
    life: orNull(upTo(100)),
    foodComplete: oneOf([true, false]),
    dayType: line,
  }),
  reflection: shape({ day, note: long }),
  milestone: (v) =>
    shape({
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
  posting: (v) =>
    shape({
      role: named,
      company: named,
      city: line,
      work: line,
      pay: line,
      source: line,
      provider: line,
      externalId: line,
      url: orBlank(web),
      canonical: text(2100),
      description: long,
      gaps: long,
      notes: long,
    })(v) && v.canonical === canonicalUrl(v.url),
  application: shape({
    channel: oneOf(channels),
    cv: line,
    referral: line,
    contact: line,
    step: line,
    followUp: orBlank(day),
    offer: orNull(
      shape({
        currency: (v) => typeof v === "string" && /^[A-Z]{3}$/.test(v),
        base: orNull(amount),
        bonus: orNull(amount),
        equity: orNull(amount),
        joining: orNull(amount),
        benefits: long,
      }),
    ),
  }),
  stage: shape({ stage: oneOf(stages), day, note: long }),
  round: (c) => {
    if (!plain(c)) return false;
    const { fold, ...v } = c as Bodies["round"];
    return round(v) && settled({ ...v, fold });
  },
  topic: withOptional(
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
  log: withOptional(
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
  library: withOptional(
    {
      title: named,
      instructions: long,
      link: orBlank(web),
      amount: line,
      minutes: orNull(minutes),
    },
    { category: orBlank(oneOf(categories)), demo, equipment: line },
  ),
  routine: shape({
    title: named,
    area: oneOf(areas),
    objective: long,
    steps: listOf(shape({ item: id, amount: line, minutes: orNull(minutes) })),
  }),
  plan: (v) =>
    shape({
      entry,
      day: orBlank(day),
      title: named,
      objective: long,
      steps: listOf(
        withOptional(
          {
            key: stepKey,
            item: id,
            title: named,
            amount: line,
            minutes: orNull(minutes),
            instructions: long,
            link: orBlank(web),
          },
          { demo, category: orBlank(oneOf(categories)), equipment: line },
        ),
      ),
    })(v) &&
    new Set(v.steps.map((s: PlanStep) => s.key)).size === v.steps.length,
  progress: withOptional(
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
  ride: (v) =>
    shape({ ...riding, time: orBlank(clock), entry: orBlank(entry) })(v) &&
    measured(v),
  rideTarget: (v) => shape({ ...riding, entry })(v) && measured(v),
  ftp: shape({ day, watts: whole(1, 2500), note: long }),
  goal: shape({
    metric: oneOf(goalMetrics),
    value: (v) => upTo(100000)(v) && v > 0,
    from: day,
    due: orBlank(day),
    note: long,
  }),
  sleep: shape({
    day,
    minutes: whole(0, 1440),
    bed: orBlank(clock),
    wake: orBlank(clock),
    quality: orNull(whole(1, 5)),
    note: long,
  }),
  symptom: shape({
    day,
    time: orBlank(clock),
    area: named,
    type: oneOf(symptomTypes),
    severity: rating,
    when: orBlank(oneOf(symptomTimes)),
    entry: orBlank(entry),
    note: long,
  }),
  recipe: shape({
    title: named,
    servings: above(100),
    prep: orNull(minutes),
    cook: orNull(minutes),
    items: listOf(shape(foodItem)),
    steps: long,
    diet: line,
    storage: long,
    link: orBlank(web),
    clip: (v) => demo(v) && !v.startsWith("move:"),
  }),
  meal: withOptional(
    { ...mealFields, steps: long },
    { origin: oneOf(["recipe", "typed"]) },
  ),
  food: withOptional(mealFields, {
    origin: oneOf(["recipe", "plan", "typed"]),
    dish: id,
  }),
  drink: (v) =>
    shape({
      day,
      time: orBlank(clock),
      title: named,
      ml: orNull(above(20000)),
      sodium: orNull(upTo(100000)),
      potassium: orNull(upTo(100000)),
      magnesium: orNull(upTo(100000)),
      note: long,
    })(v) && some("ml", "sodium", "potassium", "magnesium")(v),
  supplement: shape({
    day,
    time: orBlank(clock),
    title: named,
    quantity: orNull(above(1000000)),
    unit: oneOf(doseUnits),
    note: long,
  }),
  intake: (v) =>
    shape({
      from: day,
      ...nutrition,
      water: orNull(above(20000)),
      note: long,
    })(v) && some(...nutrients, "water")(v),
  study: shape({ entry }),
  prep: shape({ entry }),
};
export const parents: Record<Kind, Kind | null> = {
  checkin: null,
  reflection: null,
  milestone: null,
  posting: null,
  application: "posting",
  stage: "application",
  round: "application",
  // A topic can point back to the interview round it came from.
  topic: "round",
  log: "topic",
  library: null,
  routine: null,
  plan: "routine",
  progress: "plan",
  study: "topic",
  prep: "round",
  ride: null,
  rideTarget: null,
  ftp: null,
  goal: null,
  sleep: null,
  symptom: null,
  recipe: null,
  meal: "recipe",
  food: "meal",
  drink: null,
  supplement: null,
  intake: null,
};
// Kinds whose parent can be left out.
const loose: Kind[] = ["topic", "meal", "food"];
function validChange(c: unknown): c is Change {
  if (!plain(c) || typeof c.kind !== "string" || !Object.hasOwn(bodies, c.kind))
    return false;
  const kind = c.kind as Kind;
  return (
    id(c.id) &&
    typeof c.archived === "boolean" &&
    (c.parent === null
      ? parents[kind] === null || loose.includes(kind)
      : parents[kind] !== null && id(c.parent)) &&
    bodies[kind](c.body) &&
    (!(kind === "checkin" || kind === "reflection") ||
      c.id === kind + "-" + (c.body as Bodies["checkin"]).day) &&
    // One progress record per step, whichever device logs it.
    (kind !== "progress" ||
      c.id === c.parent + "-" + (c.body as Bodies["progress"]).step) &&
    // One record per night, so a correction never counts twice.
    (kind !== "sleep" || c.id === "sleep-" + (c.body as Bodies["sleep"]).day)
  );
}
// Links held inside a body. Parents are enforced by the database.
export function refsOf(changes: Change[]) {
  const own = new Set(changes.map((c) => c.kind + "/" + c.id));
  const upload = (demo?: Demo) =>
    demo?.startsWith("file:") ? [{ kind: "media", id: demo.slice(5) }] : [];
  return changes
    .flatMap((c) =>
      c.kind === "library"
        ? upload(c.body.demo)
        : c.kind === "recipe"
          ? upload(c.body.clip)
          : c.kind === "routine"
            ? c.body.steps.map((s) => ({ kind: "library", id: s.item }))
            : c.kind === "plan"
              ? [
                  { kind: "entry", id: c.body.entry },
                  ...c.body.steps.flatMap((s) => [
                    { kind: "library", id: s.item },
                    ...upload(s.demo),
                  ]),
                ]
              : "entry" in c.body && c.body.entry
                ? [{ kind: "entry", id: c.body.entry }]
                : [],
    )
    .filter((r) => !own.has(r.kind + "/" + r.id));
}
export function validChanges(input: unknown): input is Change[] {
  return (
    Array.isArray(input) &&
    input.length > 0 &&
    input.length <= 500 &&
    input.every(validChange) &&
    new Set(input.map((c) => c.kind + "/" + c.id)).size === input.length
  );
}

const tracking = /^(utm_.*|gclid|fbclid|trk|trackingid|refid)$/i;
function cleanQuery(search: string) {
  const params = new URLSearchParams(search);
  for (const key of [...params.keys()])
    if (tracking.test(key)) params.delete(key);
  params.sort();
  return params.size ? "?" + params : "";
}
// Used only to compare postings. The original link is what the user opens.
export function canonicalUrl(url: string) {
  if (!web(url)) return "";
  const u = new URL(url);
  const query = cleanQuery(u.search);
  // "#/jobs/1" and "#!/jobs/1" name a page. Other fragments are anchors.
  const route = /^#!?\//.test(u.hash)
    ? u.hash.replace(/\?.*$/, cleanQuery).replace(/\/+(?=\?|$)/, "")
    : "";
  return (
    u.host.replace(/^www\./, "") +
    u.pathname.replace(/\/+$/, "") +
    query +
    route
  );
}

export type JobRow = {
  state: "New" | "Already saved" | "Invalid";
  label: string;
  body: Bodies["posting"];
};
const jobFields = [
  "role",
  "company",
  "city",
  "work",
  "pay",
  "source",
  "provider",
  "externalId",
  "url",
  "description",
  "gaps",
  "notes",
] as const;
export function sameJob(a: Bodies["posting"], b: Bodies["posting"]) {
  return (
    (!!a.externalId &&
      a.externalId === b.externalId &&
      a.provider === b.provider) ||
    (!!a.canonical && a.canonical === b.canonical)
  );
}
// Accepts { version: 1, jobs: [...] } or a plain list of jobs.
export function previewJobs(input: unknown, records: Rec[]): JobRow[] {
  const jobs = Array.isArray(input)
    ? input
    : plain(input) && input.version === 1
      ? input.jobs
      : undefined;
  if (!Array.isArray(jobs) || !jobs.length || jobs.length > 500)
    throw Error("Expected version 1 with a list of 1 to 500 jobs.");
  const known = records
    .filter((r) => r.kind === "posting")
    .map((r) => (r as Rec<"posting">).body);
  return jobs.map((job: unknown, i) => {
    const source = plain(job) ? job : {};
    const body = Object.fromEntries(
      jobFields.map((key) => {
        const value = source[key] ?? "";
        return [key, typeof value === "string" ? value.trim() : value];
      }),
    ) as Bodies["posting"];
    if (typeof body.provider === "string")
      body.provider = body.provider.toLowerCase();
    body.canonical = canonicalUrl(body.url);
    const label =
      [body.role, body.company]
        .filter((v) => typeof v === "string" && v)
        .join(" at ") || "Job " + (i + 1);
    if (
      !bodies.posting(body) ||
      !(body.canonical || (body.provider && body.externalId))
    )
      return { state: "Invalid", label, body };
    if (known.some((k) => sameJob(k, body)))
      return { state: "Already saved", label, body };
    known.push(body);
    return { state: "New", label, body };
  });
}
