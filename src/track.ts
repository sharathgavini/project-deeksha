import { parents } from "./trackTypes.ts";
// Every write is one statement gated by the account revision, so a change set
// either lands completely or not at all.
export const trackSchema = [
  "CREATE TABLE IF NOT EXISTS records(owner int REFERENCES users(id), kind text, id text, parent_kind text, parent text, archived boolean NOT NULL, body jsonb NOT NULL, seq bigserial, PRIMARY KEY(owner,kind,id), FOREIGN KEY(owner,parent_kind,parent) REFERENCES records(owner,kind,id))",
  "CREATE UNIQUE INDEX IF NOT EXISTS posting_provider ON records(owner,(body->>'provider'),(body->>'externalId')) WHERE kind='posting' AND body->>'externalId'<>''",
  "CREATE UNIQUE INDEX IF NOT EXISTS posting_url ON records(owner,md5(body->>'canonical')) WHERE kind='posting' AND body->>'canonical'<>''",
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
export const writeRecords = `WITH ${gate}, r AS (
 INSERT INTO records(owner,kind,id,parent_kind,parent,archived,body)
 SELECT c.id,x.kind,x.id,CASE WHEN x.parent IS NOT NULL THEN CASE x.kind ${links} END END,x.parent,x.archived,x.body
 FROM changed c CROSS JOIN LATERAL jsonb_to_recordset($1::jsonb) AS x(kind text,id text,parent text,archived boolean,body jsonb)
 ON CONFLICT(owner,kind,id) DO UPDATE SET archived=excluded.archived,body=excluded.body
) SELECT rev FROM changed`;
// Postings already saved, by provider ID or by link, are left untouched.
export const importRecords = `WITH ${gate}, r AS (
 INSERT INTO records(owner,kind,id,archived,body)
 SELECT c.id,'posting',x.id,false,x.body
 FROM changed c CROSS JOIN LATERAL jsonb_to_recordset($1::jsonb) AS x(id text,body jsonb)
 ON CONFLICT DO NOTHING RETURNING *
) SELECT rev,(SELECT COALESCE(jsonb_agg(${shape} ORDER BY seq),'[]'::jsonb) FROM r) AS added FROM changed`;
