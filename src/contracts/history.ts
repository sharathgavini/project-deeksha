// How a page asks for history. An account grows by about thirty rows a day, so
// no request returns all of it. A page starts with the last weeks and what is
// ahead, and asks for the rest when a screen needs it.
import { plain } from "./checks.ts";
import type { Category } from "./exercises.ts";
import type { Item, Mode } from "./plan.ts";
import type { Kind, Rec } from "./records.ts";

// Rows that a screen needs together. Every kind that is not in one of these is
// kept because it is in use rather than because of its day, such as a recipe, a
// topic or a goal, and always comes with the account.
export const lanes = {
  // Entries, day modes, and what is planned and logged in each block.
  agenda: ["plan", "progress", "rideTarget", "study", "prep"],
  food: ["meal", "food", "drink", "supplement"],
  training: ["ride", "sleep", "symptom"],
  learning: ["log"],
  // Applications come with the week in which they reached an interview.
  review: ["checkin", "reflection", "weeklyTarget"],
} as const satisfies Record<string, readonly Kind[]>;
export type Lane = keyof typeof lanes;
// Jobs come with the account only while an interview is scheduled.
export const careerKinds = [
  "posting",
  "application",
  "stage",
  "round",
] as const;
export const lifeKinds = ["asset", "service", "decision", "project"] as const;
export const createKinds = ["content", "session", "post"] as const;
export const listed = ["ride", "sleep", "symptom"] as const;
export type Listed = (typeof listed)[number];
// Kinds that a page is told of when there are any from before its days. Work can
// be logged in blocks that were all removed, so the entries do not tell.
export const olderKinds = [...listed, "progress"] as const;

// Something a page names without having to send it.
export type Ref = { kind: Kind | "entry"; id: string };

// Rows of any kind. Every row comes with the ones it cannot be understood
// without: a block with all its plans and their logs, a log with its block, a
// meal with what was eaten of it. Those can lie outside the days asked for.
export type Page = {
  // The revision these rows were read at.
  rev: number;
  items: Item[];
  modes: Record<string, Mode>;
  records: Rec[];
  // The place of each record in the order they were first saved. It decides
  // between two records of the same day.
  seqs: number[];
  // Send it as `after` for the rest. Null on the last page.
  next: string | null;
};

// One exercise over all the years, as Health lists it.
export type ExerciseSummary = {
  item: string;
  title: string;
  sessions: number;
  // Whether any set ever had a load.
  loaded: boolean;
  // The latest log, and the latest one of the session before it.
  last: Rec<"progress">;
  before: Rec<"progress"> | null;
};
// A log with what its plan says about it, without the rest of the plan.
export type ExerciseLog = {
  log: Rec<"progress">;
  seq: number;
  entry: string;
  title: string;
  category: Category | "";
};

type Paged = { after?: string };
export type HistoryViews = {
  // The rows of these lanes from one day to another, at most `maxDays`.
  period: {
    request: { lanes: Lane[]; from: string; to: string } & Paged;
    response: Page;
  };
  // One kind, the latest day first, from before a day on.
  list: {
    request: { kind: Listed; before: string } & Paged;
    response: Page;
  };
  // Logged food that has a photo, the latest day first. A text looks through
  // the titles and the foods.
  search: { request: { text: string } & Paged; response: Page };
  photos: { request: { meal?: string; text?: string } & Paged; response: Page };
  // Entries, the latest day first and the ones without a day last. A text looks
  // through all of them. An area leaves out those that come with the account.
  // Neither has removed ones. Those are a list of their own, the latest removed
  // first.
  entries: {
    request: (
      { text: string } | { area: string; from: string } | { removed: true }
    ) &
      Paged;
    response: Page;
  };
  // Every log of one topic, and the interview that it came from.
  topic: { request: { id: string } & Paged; response: Page };
  // Every session of one study plan, with the topics it is linked to.
  studyPlan: { request: { id: string } & Paged; response: Page };
  // Every job, application, stage and round.
  career: { request: Paged; response: Page };
  life: { request: Paged; response: Page };
  create: { request: Paged; response: Page };
  // Mondays of the last twelve weeks before a day that have blocks to copy.
  weeks: { request: { before: string }; response: { weeks: string[] } };
  exercises: {
    request: { category: Category };
    response: { rev: number; exercises: ExerciseSummary[] };
  };
  // Logs of one exercise, the latest first, in whole days. `until` starts at a
  // day, `before` starts below one. `log` is always part of the answer when it
  // is saved, whatever its day. `more` tells whether older ones exist.
  exercise: {
    request: {
      item: string;
      category?: Category;
      until?: string;
      before?: string;
      log?: string;
    };
    response: { rev: number; logs: ExerciseLog[]; more: boolean };
  };
};
export type HistoryView = keyof HistoryViews;
export type HistoryRequest = {
  [V in HistoryView]: { view: V } & HistoryViews[V]["request"];
}[HistoryView];

// Counted by the database from all logs of a topic, for its next recall.
export type TopicLogs = {
  // Attempts that are not archived.
  attempts: number;
  // The recalls of its latest recall day. Earlier ones no longer matter.
  recalls: Rec<"log">[];
};
// Whether there is anything before the first day that came with the account.
export type Older = {
  // The day of the oldest entry, or blank.
  entry: string;
  areas: string[];
  kinds: (typeof olderKinds)[number][];
};
// What the forms suggest from all of the years.
export type Suggested = {
  // The latest eight different ones of each.
  drinks: Rec<"drink">[];
  supplements: Rec<"supplement">[];
  // Body parts of symptoms.
  bodyParts: string[];
};

// Rows on one page, and how much text they may hold together. The second keeps
// a page of long notes from filling the memory of the server. The first lets an
// account with five years of topics start with one page.
export const maxRows = 5000;
export const maxText = 1_500_000;
export const maxDays = 400;
export const maxRefs = 1000;

export const validRefs = (v: unknown): v is Ref[] =>
  Array.isArray(v) &&
  v.length <= maxRefs &&
  v.every(
    (r) =>
      plain(r) &&
      typeof r.kind === "string" &&
      typeof r.id === "string" &&
      r.id.length <= 500,
  );
