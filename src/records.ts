import { randomUUID } from "node:crypto";
import type { Revision } from "./contracts/api.ts";
import { previewJobs } from "./contracts/jobs.ts";
import { validMutation } from "./contracts/plan.ts";
import {
  parents,
  refsOf,
  validChanges,
  type Change,
  type Rec,
} from "./contracts/records.ts";
import type { Query } from "./database.ts";
import type { Routes } from "./http.ts";
import { write, writeEntries } from "./planner.ts";

// Every write is one statement gated by the account revision, so a change set
// either lands completely or not at all.
export const trackSchema = [
  "CREATE TABLE IF NOT EXISTS records(owner int REFERENCES users(id), kind text, id text, parent_kind text, parent text, archived boolean NOT NULL, body jsonb NOT NULL, seq bigserial, PRIMARY KEY(owner,kind,id), FOREIGN KEY(owner,parent_kind,parent) REFERENCES records(owner,kind,id))",
  "CREATE UNIQUE INDEX IF NOT EXISTS posting_provider ON records(owner,(body->>'provider'),(body->>'externalId')) WHERE kind='posting' AND body->>'externalId'<>''",
  "CREATE UNIQUE INDEX IF NOT EXISTS posting_url ON records(owner,md5(body->>'canonical')) WHERE kind='posting' AND body->>'canonical'<>''",
  "CREATE UNIQUE INDEX IF NOT EXISTS plan_entry ON records(owner,md5(body->>'entry')) WHERE kind='plan' AND NOT archived",
  "CREATE UNIQUE INDEX IF NOT EXISTS ride_target ON records(owner,md5(body->>'entry')) WHERE kind='rideTarget' AND NOT archived",
  "CREATE UNIQUE INDEX IF NOT EXISTS entry_link ON records(owner,kind,parent,md5(body->>'entry')) WHERE kind IN ('study','prep')",
];
const shape =
  "jsonb_build_object('kind',kind,'id',id,'parent',parent,'archived',archived,'body',body)";
export const readRecords = `SELECT COALESCE(jsonb_agg(${shape} ORDER BY seq),'[]'::jsonb) AS records FROM records WHERE owner=$1`;
const gate =
  "changed AS (UPDATE users SET rev=rev+1 WHERE id=$2 AND rev=$3 RETURNING id,rev)";
const links = Object.entries(parents)
  .filter(([, parent]) => parent)
  .map(([kind, parent]) => `WHEN '${kind}' THEN '${parent}'`)
  .join(" ");
// A record never moves to a different parent.
const put = (param: string) => `r AS (
 INSERT INTO records(owner,kind,id,parent_kind,parent,archived,body)
 SELECT c.id,x.kind,x.id,CASE WHEN x.parent IS NOT NULL THEN CASE x.kind ${links} END END,x.parent,x.archived,x.body
 FROM changed c CROSS JOIN LATERAL jsonb_to_recordset(${param}::jsonb) AS x(kind text,id text,parent text,archived boolean,body jsonb)
 ON CONFLICT(owner,kind,id) DO UPDATE SET archived=excluded.archived,body=excluded.body
)`;
export const writeRecords = `WITH ${gate}, ${put("$1")} SELECT rev FROM changed`;
// Entries and records in one statement, so a planned week never lands in part.
export const writeBoth = `${writeEntries}, ${put("$4")} SELECT rev FROM changed`;
// Returns the first link that does not belong to this account. Nothing is ever
// deleted, so a link that exists here still exists when the write runs.
export const missingRefs = `SELECT r.kind FROM jsonb_to_recordset($1::jsonb) AS r(kind text,id text)
WHERE NOT CASE WHEN r.kind='entry' THEN EXISTS(SELECT 1 FROM entries e WHERE e.owner=$2 AND e.id=r.id)
WHEN r.kind='media' THEN EXISTS(SELECT 1 FROM media m WHERE m.owner=$2 AND m.id=r.id)
ELSE EXISTS(SELECT 1 FROM records x WHERE x.owner=$2 AND x.kind=r.kind AND x.id=r.id) END LIMIT 1`;
// Postings already saved, by provider ID or by link, are left untouched.
export const importRecords = `WITH ${gate}, r AS (
 INSERT INTO records(owner,kind,id,archived,body)
 SELECT c.id,'posting',x.id,false,x.body
 FROM changed c CROSS JOIN LATERAL jsonb_to_recordset($1::jsonb) AS x(id text,body jsonb)
 ON CONFLICT DO NOTHING RETURNING *
) SELECT rev,(SELECT COALESCE(jsonb_agg(${shape} ORDER BY seq),'[]'::jsonb) FROM r) AS added FROM changed`;

// Saving what one person owns. An answer of 409 means that the account changed
// since the revision the page last read, and nothing was written.
export function recordRoutes(
  query: Query,
): Routes<"save" | "track" | "import"> {
  // Whether every link in these changes belongs to the owner. `saving` holds
  // agenda blocks that are saved in the same request.
  const linksExist = async (
    changes: Change[],
    owner: string,
    saving = new Set<string>(),
  ) => {
    const refs = refsOf(changes).filter(
      (r) => r.kind !== "entry" || !saving.has(r.id),
    );
    return (
      !refs.length ||
      !(await query(missingRefs, [JSON.stringify(refs), owner])).length
    );
  };
  return {
    save: async (owner, b) => {
      if (!validMutation(b)) return [400];
      const { changes } = b as { changes?: unknown };
      const args = [JSON.stringify(b.data), owner, String(b.rev)];
      if (changes !== undefined) {
        if (!validChanges(changes)) return [400];
        // A plan may belong to a block saved with it.
        const saving = new Set(b.data.items.map((i) => i.id));
        if (!(await linksExist(changes, owner, saving))) return [400];
        args.push(JSON.stringify(changes));
      }
      const [updated] = await query<Revision>(
        changes ? writeBoth : write,
        args,
      );
      return updated ? [200, updated] : [409];
    },
    track: async (owner, b) => {
      if (!Number.isSafeInteger(b.rev) || !validChanges(b.changes))
        return [400];
      if (!(await linksExist(b.changes, owner))) return [400];
      const [updated] = await query<Revision>(writeRecords, [
        JSON.stringify(b.changes),
        owner,
        String(b.rev),
      ]);
      return updated ? [200, updated] : [409];
    },
    import: async (owner, b) => {
      if (!Number.isSafeInteger(b.rev) || !Array.isArray(b.jobs)) return [400];
      if (!b.jobs.length || b.jobs.length > 500) return [400];
      const rows = previewJobs(b.jobs, []);
      if (rows.some((row) => row.state === "Invalid")) return [400];
      const added = rows
        .filter((row) => row.state === "New")
        .map(({ body }) => ({ id: randomUUID(), body }));
      const [updated] = await query<Revision & { added: Rec[] }>(
        importRecords,
        [JSON.stringify(added), owner, String(b.rev)],
      );
      return updated ? [200, updated] : [409];
    },
  };
}
