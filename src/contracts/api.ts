// What each address takes and returns. Types only, shared by the server, the
// app, the tests and the demo script. The server still checks every request.
import type {
  HistoryRequest,
  HistoryView,
  HistoryViews,
  Older,
  Ref,
  Suggested,
  TopicLogs,
} from "./history.ts";
import type { Home, Shared, SharedChange, TickRequest } from "./household.ts";
import type { Data, Mutation } from "./plan.ts";
import type { Media } from "./media.ts";
import type { Bodies, Rec } from "./records.ts";

// What a page starts with: everything that is in use, entries and logs from
// `from` on, what is still pending from before, and figures about the rest.
// `rev` counts the changes to a person's own entries and records. A household
// has counters of its own.
export type Account = {
  id: number;
  name: string;
  rev: number;
  data: Data | null;
  records: Rec[];
  // The place of each record in the order they were first saved.
  seqs: number[];
  // The first day that is complete.
  from: string;
  // Set when the rest has to be asked for with `after`. A page is not complete
  // before that.
  next: string | null;
  older: Older;
  topics: Record<string, TopicLogs>;
  suggested: Suggested;
  media: Media[];
  home: Home | null;
  // Whether a local model can suggest an area.
  model: boolean;
  demo: boolean;
};
export type Revision = { rev: number };

type HomeRequest =
  // A look for changes since these counters. Every answer with a household
  // holds its meals and ticks from the Monday `from` on.
  | { id: number; rev: number; ticks: number; from: string }
  | {
      action: "start" | "invite" | "join" | "leave";
      code?: string;
      from?: string;
    }
  // The meals and ticks of earlier weeks, at most eight.
  | { weeks: { from: string; to: string } }
  // Each dish that was ever planned, as it was the last time.
  | { dishes: true };
export type HomeAnswer = {
  // Nothing changed since the counters that were sent, so there is no `home`.
  same?: true;
  home?: Home | null;
  // Only for `weeks`, and with the counters they were read at.
  earlier?: Pick<Home, "id" | "rev" | "ticks"> & { shared: Shared[] };
  // Only for `dishes`.
  dishes?: Shared<"dish">[];
  // Only after "invite".
  code?: string;
};

import type { RestoreRequest, RestoreResult } from "./reporting.ts";
import type { AccessRequest, AccessResult } from "./access.ts";
import type { DailyNote, DailyNoteRequest } from "./dailyNote.ts";
import type { CalendarRequest, CalendarResult } from "./calendar.ts";
import type { GarminCyclingHistory, GarminHistory } from "./garmin.ts";
export type Api = {
  purge: { request: { id: string; rev: number }; response: Revision };
  garmin: { request: { end: string }; response: GarminHistory };
  garminCycling: {
    request: { start: string; end: string; sport?: "cycling" | "strength" };
    response: GarminCyclingHistory;
  };
  calendar: { request: CalendarRequest; response: CalendarResult };
  dailyNote: {
    request: DailyNoteRequest;
    response: { note: DailyNote | null };
  };
  access: { request: AccessRequest; response: AccessResult };
  restore: { request: RestoreRequest; response: RestoreResult };
  // `keep` names rows that have to be in the answer whatever their day, such as
  // the ones that a refused save was about.
  read: {
    request: { from: string; keep?: Ref[]; after?: string };
    response: Account;
  };
  // The cheap question whether anything was saved elsewhere.
  revision: { request: object; response: Revision };
  history: {
    request: HistoryRequest;
    response: HistoryViews[HistoryView]["response"];
  };
  // Entries and records of one planned week land together or not at all.
  // `fresh` names rows in the request that the page believes are new. If one
  // exists after all, nothing is saved and the answer is a conflict, so a page
  // never replaces what it has not loaded.
  save: {
    request: Mutation & { changes?: Rec[]; fresh?: Ref[] };
    response: Revision;
  };
  track: {
    request: { rev: number; changes: Rec[]; fresh?: Ref[] };
    response: Revision;
  };
  import: {
    request: { rev: number; jobs: Bodies["posting"][] };
    // `added` leaves out jobs that were saved before.
    response: Revision & { added: Rec[] };
  };
  home: { request: HomeRequest; response: HomeAnswer };
  share: {
    request: { home: number; rev: number; changes: SharedChange[] };
    response: Revision;
  };
  tick: { request: TickRequest; response: { ticks: number } };
  login: { request: Credentials; response: object };
  join: { request: Credentials & { invite: string }; response: object };
  logout: { request: object; response: object };
  classify: { request: { text: string }; response: { category: string } };
};
type Credentials = { name: string; password: string };
