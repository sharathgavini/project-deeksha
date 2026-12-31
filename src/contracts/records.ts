// Everything a person tracks is a record: a kind, an ID, perhaps a parent, and a
// body in the shape its kind asks for. Each area describes its own kinds.
import { lifeChecks, type LifeBodies } from "./life.ts";
import { reportingChecks, type ReportingBodies } from "./reporting.ts";
import { buyingId } from "./buying.ts";
import { type CareerBodies, careerChecks } from "./career.ts";
import { type Check, plain, id } from "./checks.ts";
import { type CreateBodies, createChecks } from "./create.ts";
import type { Demo } from "./exercises.ts";
import { type HealthBodies, healthChecks } from "./health.ts";
import { type LearnBodies, learnChecks } from "./learn.ts";
import { type NutritionBodies, nutritionChecks } from "./nutrition.ts";
import { type ProgressBodies, progressChecks } from "./progress.ts";
import { repeatId } from "./repeats.ts";
import { type RoutineBodies, routineChecks } from "./routines.ts";

export type Bodies = LifeBodies &
  ProgressBodies &
  ReportingBodies &
  CareerBodies &
  LearnBodies &
  CreateBodies &
  RoutineBodies &
  HealthBodies &
  NutritionBodies;
const bodies: Record<Kind, Check> = {
  ...progressChecks,
  ...reportingChecks,
  ...lifeChecks,
  ...careerChecks,
  ...learnChecks,
  ...createChecks,
  ...routineChecks,
  ...healthChecks,
  ...nutritionChecks,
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
export const parents: Record<Kind, Kind | null> = {
  checkin: null,
  weeklyTarget: null,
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
  studyPlan: null,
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
  mealTimes: null,
  buying: null,
  mealRepeat: null,
  asset: null,
  service: "asset",
  decision: null,
  project: null,
  content: null,
  session: "content",
  post: "content",
};
// Kinds whose parent can be left out.
const loose: Kind[] = ["topic", "meal", "food", "plan"];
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
    (!(
      kind === "checkin" ||
      kind === "weeklyTarget" ||
      kind === "reflection"
    ) ||
      c.id === kind + "-" + (c.body as Bodies["checkin"]).day) &&
    // One progress record per step, whichever device logs it.
    (kind !== "progress" ||
      c.id === c.parent + "-" + (c.body as Bodies["progress"]).step) &&
    (kind !== "mealTimes" || c.id === "meal-times") &&
    (kind !== "buying" || c.id === buyingId) &&
    (kind !== "mealRepeat" || repeatId(c.id)) &&
    // Its photo goes with it.
    !(kind === "food" && c.archived && "photo" in (c.body as Bodies["food"])) &&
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
      c.kind === "asset"
        ? [
            ...c.body.moves
              .filter((m) => m.parent)
              .map((m) => ({ kind: "asset", id: m.parent })),
            ...c.body.files.map((f) => ({ kind: "media", id: f.id })),
          ]
        : c.kind === "decision"
          ? [
              { kind: "asset", id: c.body.asset },
              { kind: "milestone", id: c.body.milestone },
            ].filter((r) => r.id)
          : c.kind === "library"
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
                  : c.kind === "studyPlan"
                    ? c.body.sessions.map((id) => ({ kind: "entry", id }))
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
