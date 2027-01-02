export const permissions = [
  "planning",
  "summaries",
  "pending",
  "schedule",
  "jobs",
  "applications",
  "logs",
  "note",
] as const;
export type Permission = (typeof permissions)[number];
export type AccessRequest =
  | { action: "invite" | "list" | "signOutAll" }
  | { action: "endSession"; id: string }
  | { action: "changePassword"; password: string; next: string }
  | { action: "removeAccount"; password: string; confirm: string }
  | { action: "grant"; scopes: Permission[] }
  | {
      action: "approveUndo" | "approveWeek" | "rejectWeek" | "undoWeek";
      id: string;
    }
  | {
      action: "approve" | "reject" | "revoke" | "allowNote" | "stopNote";
      id: string;
    };
export type AccessKey = { id: string; scopes: Permission[]; expires: string };
export type ConnectedApp = {
  id: string;
  name: string;
  expires: string;
  // May read the digest and write a daily note.
  note: boolean;
};
export type MoveRequest = {
  id: string;
  title: string;
  before: string;
  after: string;
};
export type WeekReview = {
  id: string;
  start: string;
  summary: string;
  blocks: {
    day: string;
    time?: string;
    minutes?: number;
    title: string;
    area: string;
    note?: string;
    [k: string]: unknown;
  }[];
  groceries: string[];
  conflicts: string[];
  status: "pending" | "approved" | "undo";
  stale: boolean;
};
export type AccessResult = {
  sessions?: { id: string; current: boolean; expires: string }[];
  weeks?: WeekReview[];
  admin: boolean;
  keys: AccessKey[];
  apps?: ConnectedApp[];
  requests: MoveRequest[];
  // Only the response that issued a capability ever includes its secret.
  secret?: string;
};
