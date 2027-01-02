import { randomBytes, randomUUID, createHash } from "node:crypto";
import {
  permissions,
  type AccessKey,
  type ConnectedApp,
  type MoveRequest,
} from "../contracts/access.ts";
import type { Routes } from "../http.ts";
import { reviewWeeks, decideWeek } from "../planning/weekly/store.ts";
import type { Query } from "../db/database.ts";
import { accountSettings, sessionList } from "./accountSettings.ts";

export const accessSchema = [
  "CREATE TABLE IF NOT EXISTS access_keys(id uuid PRIMARY KEY, owner int NOT NULL REFERENCES users(id), digest text UNIQUE NOT NULL, scopes jsonb NOT NULL, expires timestamptz NOT NULL)",
  "CREATE INDEX IF NOT EXISTS keys_owner ON access_keys(owner,expires)",
  "CREATE TABLE IF NOT EXISTS move_requests(id uuid PRIMARY KEY, grant_id uuid NOT NULL REFERENCES access_keys(id) ON DELETE CASCADE, nonce text NOT NULL, change jsonb NOT NULL, state text NOT NULL DEFAULT 'pending', UNIQUE(grant_id,nonce))",
  "CREATE TABLE IF NOT EXISTS week_requests(id uuid PRIMARY KEY,grant_id uuid NOT NULL REFERENCES access_keys(id) ON DELETE CASCADE, nonce text NOT NULL, fingerprint text NOT NULL, rev int NOT NULL, state text NOT NULL DEFAULT 'pending', created timestamptz DEFAULT now(), plan jsonb NOT NULL, UNIQUE(grant_id,nonce))",
];
export const keyDigest = (secret: string) =>
  createHash("sha256").update(secret).digest("hex");

// A connected app has planning, and the daily note when the owner allowed it. A
// grant with any other permission never belongs to one.
export const appGrant = `scopes ? 'planning' AND scopes <@ '["planning","note"]'::jsonb`;

// No API token accepts proposals. This statement runs exclusively on the
// signed-in, same-origin approval route. A concurrent edit invalidates the diff.
const approve = `WITH proposed AS (
 SELECT p.id,p.change FROM move_requests p JOIN access_keys k ON k.id=p.grant_id
 WHERE k.owner=$1 AND k.expires>now() AND p.id=$2 AND state='pending' AND k.scopes ? 'schedule'
 FOR UPDATE OF p,k
), accepted AS (
 UPDATE users SET rev=rev+1 FROM proposed p
 WHERE users.id=$1 AND rev=(p.change->>'rev')::int RETURNING p.id,p.change
), moved AS (
 UPDATE entries e SET day=a.change->>'day',at_time=a.change->>'time'
 FROM accepted a WHERE e.owner=$1 AND e.id=a.change->>'entry'
 RETURNING a.id
)
UPDATE move_requests SET state='approved' WHERE id IN (SELECT id FROM moved) RETURNING id`;

export function accessRoute(
  query: Query,
  adminId?: string,
): Routes<"access">["access"] {
  const changeSettings = accountSettings(query);
  return async (owner, input) => {
    const { action, id, scopes, session } = input;
    if (typeof session !== "string") return [401];
    const admin = owner === adminId;
    let secret: string | undefined;
    if (
      action === "removeAccount" ||
      action === "changePassword" ||
      action === "endSession"
    ) {
      const problem = await changeSettings(owner, input, session);
      if (problem) return [problem];
      if (action === "removeAccount")
        return [200, { admin: false, keys: [], requests: [] }];
    } else if (action === "invite" || action === "grant") {
      if (action === "invite" && !admin) return [403];
      if (
        action === "grant" &&
        (!Array.isArray(scopes) ||
          !scopes.length ||
          new Set(scopes).size !== scopes.length ||
          !scopes.every((s) => permissions.includes(s)))
      )
        return [400];
      secret = randomBytes(32).toString("hex");
      await query("DELETE FROM access_keys WHERE expires<=now()");
      const added = await query(
        `INSERT INTO access_keys(id,owner,digest,scopes,expires)
 SELECT $1,$2,$3,$4::jsonb,now()+$5::interval WHERE (SELECT count(*) FROM access_keys WHERE owner=$2)<20 RETURNING id`,
        [
          randomUUID(),
          owner,
          keyDigest(secret),
          JSON.stringify(action === "invite" ? [] : scopes),
          action === "invite" ? "1 day" : "30 days",
        ],
      );
      if (!added.length) return [429];
    } else if (action === "signOutAll") {
      await query("DELETE FROM sessions WHERE owner=$1", [owner]);
      return [200, { admin, keys: [], requests: [] }];
    } else if (action !== "list") {
      if (
        typeof id !== "string" ||
        !/^\w{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/.test(id) ||
        !/^[a-f0-9-]+$/.test(id)
      )
        return [400];
      if (
        action === "approveUndo" ||
        action === "approveWeek" ||
        action === "rejectWeek" ||
        action === "undoWeek"
      ) {
        if (!(await decideWeek(query, owner, id, action))) return [409];
      } else if (action === "revoke") {
        const removed = await query(
          "DELETE FROM access_keys WHERE owner=$1 AND id=$2 RETURNING id",
          [owner, id],
        );
        if (!removed.length) return [404];
      } else if (action === "allowNote" || action === "stopNote") {
        const changed = await query(
          `UPDATE access_keys SET scopes=$3::jsonb WHERE owner=$1 AND id=$2 AND expires>now() AND ${appGrant} RETURNING id`,
          [
            owner,
            id,
            JSON.stringify(
              action === "allowNote" ? ["planning", "note"] : ["planning"],
            ),
          ],
        );
        if (!changed.length) return [404];
      } else if (action === "approve" || action === "reject") {
        const result = await query(
          action === "approve"
            ? approve
            : "UPDATE move_requests SET state='rejected' WHERE grant_id IN (SELECT id FROM access_keys WHERE owner=$1) AND id=$2 AND state='pending' RETURNING id",
          [owner, id],
        );
        if (!result.length) return [409];
      } else return [400];
    }
    const keys = await query<AccessKey>(
      `SELECT id,scopes,expires FROM access_keys k WHERE owner=$1 AND expires>now()
 AND NOT EXISTS (SELECT 1 FROM oauth_tokens t WHERE t.grant_id=k.id)
 AND NOT EXISTS (SELECT 1 FROM oauth_codes c WHERE c.grant_id=k.id)
 ORDER BY expires`,
      [owner],
    );
    const apps = await query<ConnectedApp>(
      `SELECT DISTINCT ON (t.grant_id) t.grant_id AS id,c.name,k.expires,k.scopes ? 'note' AS note
 FROM oauth_tokens t JOIN oauth_clients c ON c.id=t.client_id JOIN access_keys k ON k.id=t.grant_id
 WHERE k.owner=$1 AND k.expires>now() AND t.revoked IS NULL ORDER BY t.grant_id,t.expires DESC`,
      [owner],
    );
    const requests = await query<MoveRequest>(
      `SELECT p.id,e.title,e.day||' '||e.at_time AS before,p.change->>'day'||' '||(p.change->>'time') AS after
 FROM move_requests p JOIN access_keys k ON k.id=p.grant_id JOIN entries e ON e.owner=k.owner AND e.id=p.change->>'entry'
 WHERE k.owner=$1 AND k.expires>now() AND p.state='pending' ORDER BY p.id LIMIT 50`,
      [owner],
    );
    return [
      200,
      {
        admin,
        keys,
        apps,
        requests,
        secret,
        weeks: await reviewWeeks(query, owner),
        sessions: await sessionList(query, owner, session),
      },
    ];
  };
}
