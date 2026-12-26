// What each address takes and returns. Types only, shared by the server, the
// app, the tests and the demo script. The server still checks every request.
import type { Home, Shared, SharedBodies } from "../homeTypes.ts";
import type { Data, Mutation } from "../planTypes.ts";
import type { Bodies, Media, Rec } from "../trackTypes.ts";

// Everything one person sees. `rev` counts the changes to their own entries
// and records. A household has counters of its own.
export type Account = {
  id: number;
  name: string;
  rev: number;
  data: Data | null;
  records: Rec[];
  media: Media[];
  home: Home | null;
  // Whether a local model can suggest an area.
  model: boolean;
  demo: boolean;
};
export type Revision = { rev: number };

export type HomeRequest =
  // A look for changes since these counters.
  | { id: number; rev: number; ticks: number }
  | { action: "start" | "invite" | "join" | "leave"; code?: string };
export type HomeAnswer = {
  // Nothing changed since the counters that were sent, so there is no `home`.
  same?: true;
  home?: Home | null;
  // Only after "invite".
  code?: string;
};

export type Api = {
  read: { request: object; response: Account };
  // Entries and records of one planned week land together or not at all.
  save: { request: Mutation & { changes?: Rec[] }; response: Revision };
  track: { request: { rev: number; changes: Rec[] }; response: Revision };
  import: {
    request: { rev: number; jobs: Bodies["posting"][] };
    // `added` leaves out jobs that were saved before.
    response: Revision & { added: Rec[] };
  };
  home: { request: HomeRequest; response: HomeAnswer };
  share: {
    request: { home: number; rev: number; changes: Omit<Shared, "author">[] };
    response: Revision;
  };
  tick: {
    // `client` and `n` order the taps of one open page.
    request: {
      home: number;
      id: string;
      body: SharedBodies["tick"];
      client: string;
      n: number;
    };
    response: { ticks: number };
  };
  login: { request: Credentials; response: object };
  join: { request: Credentials & { invite: string }; response: object };
  logout: { request: object; response: object };
  classify: { request: { text: string }; response: { category: string } };
};
export type Credentials = { name: string; password: string };
