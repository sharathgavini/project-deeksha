export const permissions = [
  "summaries",
  "pending",
  "schedule",
  "jobs",
  "applications",
  "logs",
] as const;
export type Permission = (typeof permissions)[number];
export type AccessRequest =
  | { action: "invite" | "list" | "signOutAll" }
  | { action: "grant"; scopes: Permission[] }
  | { action: "approve" | "reject" | "revoke"; id: string };
export type AccessKey = { id: string; scopes: Permission[]; expires: string };
export type MoveRequest = {
  id: string;
  title: string;
  before: string;
  after: string;
};
export type AccessResult = {
  admin: boolean;
  keys: AccessKey[];
  requests: MoveRequest[];
  // Only the response that issued a capability ever includes its secret.
  secret?: string;
};
