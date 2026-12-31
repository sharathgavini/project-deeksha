// One page of rows. A request says which rows it wants, and this puts them in
// order, starts after the last page, cuts at the limits and only then opens
// their contents. Each page is one statement, so its rows and its revision
// belong together.
import { createHash } from "node:crypto";
import {
  maxRows,
  maxText,
  validRefs,
  type Page,
  type Ref,
} from "../contracts/history.ts";
import { parents } from "../contracts/records.ts";
import type { Query } from "./database.ts";

// Text that PostgreSQL can store: no zero byte and no half of a character.
export const storable = (v: unknown): v is string =>
  typeof v === "string" && !/\0|\p{Surrogate}/u.test(v);
export const knownRefs = (v: unknown): v is Ref[] =>
  validRefs(v) &&
  v.every(
    (r) =>
      Object.keys(r).length === 2 &&
      (r.kind === "entry" || Object.hasOwn(parents, r.kind)) &&
      storable(r.id),
  );
// Whether an input holds nothing besides these fields.
export const only = (v: Record<string, unknown>, ...fields: string[]) =>
  Object.keys(v).every((key) => fields.includes(key));

// Every row has a place `k`, its key in the order of the answer. Modes go before
// entries, and entries before records. A blank day or time sorts first.
//
// What a selection returns for each row: its place, what it is, and the space
// it takes, which is known without opening it. Of a note that is its full
// length, as one that repeats itself can be stored in a hundredth of it.
// PostgreSQL knows only the stored size of a body.
export const entryRow = (e: string) =>
  `'b'||${e}.day||' '||${e}.at_time||' '||${e}.id AS k,'entry' AS kind,${e}.id,octet_length(${e}.note) AS size`;
export const placeOf = (r: string) => `'c'||lpad(${r}.seq::text,19,'0') AS k`;
export const recordRow = (r: string) =>
  `${placeOf(r)},${r}.kind,${r}.id,pg_column_size(${r}.body) AS size`;
export const modeRow = "'a'||day AS k,'mode' AS kind,day AS id,8 AS size";

// The stored form of a row as text.
export const entryText = (e: string) =>
  `json_strip_nulls(json_build_object('id',${e}.id,'title',${e}.title,'area',${e}.area,'date',${e}.day,'time',${e}.at_time,'status',${e}.status,'note',${e}.note,'kind',${e}.kind,'timing',${e}.timing,'removed',${e}.removed))::text`;
export const recordText = (r: string) =>
  `json_build_object('kind',${r}.kind,'id',${r}.id,'parent',${r}.parent,'archived',${r}.archived,'body',${r}.body)::text`;

export type Selection = {
  // Named parts of the statement. The last one is called `wanted` and has the
  // columns above. Its rows are unlike each other. `$1` is the owner.
  parts: string[];
  args: string[];
  // The latest first.
  descending?: boolean;
  // Places on one page. Rows with the same place stay together.
  places?: number;
};

// A page can only be continued by the request that it answered. The owner is
// not part of a cursor. It comes from the session on every page.
export type Cursor = { from: string; k: string };
const sign = (request: unknown) =>
  createHash("sha256")
    .update(JSON.stringify(request))
    .digest("base64url")
    .slice(0, 16);
export const cursorFor = (request: unknown, { from, k }: Cursor) =>
  Buffer.from(JSON.stringify([sign(request), from, k])).toString("base64url");
// Undefined when it is not one of this request.
export function readCursor(
  request: unknown,
  after: unknown,
  place: RegExp,
): Cursor | undefined {
  if (typeof after !== "string") return;
  let parts: unknown;
  try {
    parts = JSON.parse(Buffer.from(after, "base64url").toString());
  } catch {
    return;
  }
  if (!Array.isArray(parts) || parts.length !== 3) return;
  const [signature, from, k] = parts as unknown[];
  if (signature !== sign(request) || !storable(from) || !storable(k)) return;
  // Only the form that was handed out, without anything around it.
  if (!place.test(k) || cursorFor(request, { from, k }) !== after) return;
  return { from, k };
}

export async function readPage(
  query: Query,
  { parts, args, descending, places = maxRows }: Selection,
  after?: string,
): Promise<Omit<Page, "next"> & { last: string | null }> {
  const order = descending ? "DESC" : "ASC";
  const beyond =
    after === undefined
      ? ""
      : `WHERE k ${descending ? "<" : ">"} $${args.length + 1}`;
  // Records come in the order they were first saved, except in a list of them.
  const recordOrder = descending && places === maxRows ? "k DESC" : "seq";
  const list = (which: string, by: string) =>
    `'['||COALESCE(string_agg(body,',' ORDER BY ${by}) FILTER (WHERE ${which}),'')||']'`;
  // Looks up one row at a time. With a join, PostgreSQL can choose to read the
  // whole table, since it cannot know how few rows are wanted.
  const found = (table: string, row: string) =>
    `CROSS JOIN LATERAL (SELECT * FROM ${table} WHERE owner=$1::int AND ${row} LIMIT 1)`;
  const [row] = await query<{
    rev: number;
    items: string;
    modes: Page["modes"] | null;
    records: string;
    seqs: number[] | null;
    last: string | null;
  }>(
    `WITH ${parts.join(",\n")},
near AS MATERIALIZED (
 SELECT * FROM (SELECT k COLLATE "C" AS k,kind,id,size FROM wanted) w ${beyond}
 ORDER BY k ${order} FETCH FIRST ${maxRows + 1} ROWS WITH TIES
), fits AS (
 SELECT *,sum(size) OVER (ORDER BY k ${order}) AS total,rank() OVER (ORDER BY k ${order}) AS place FROM near
), opened AS (
 SELECT f.k,f.kind,0 AS seq,${entryText("e")} AS body FROM fits f ${found("entries", "id=f.id")} e
 WHERE f.kind='entry' AND (f.place=1 OR f.total<=${2 * maxText})
 UNION ALL SELECT f.k,f.kind,0,m.mode FROM fits f ${found("day_modes", "day=f.id")} m
 WHERE f.kind='mode' AND (f.place=1 OR f.total<=${2 * maxText})
 UNION ALL SELECT f.k,f.kind,r.seq,${recordText("r")} FROM fits f ${found("records", "kind=f.kind AND id=f.id")} r
 WHERE f.place=1 OR f.total<=${2 * maxText}
), counted AS (
 SELECT *,sum(length(body)) OVER w AS text,count(*) OVER w AS rows,dense_rank() OVER w AS place FROM opened WINDOW w AS (ORDER BY k ${order})
), page AS MATERIALIZED (
 SELECT * FROM counted WHERE place=1 OR (place<=${places} AND rows<=${maxRows} AND text<=${maxText})
) SELECT u.rev,p.*,CASE WHEN p.count<(SELECT count(*) FROM near) THEN p.k END AS last
FROM users u CROSS JOIN (SELECT count(*),${descending ? "min" : "max"}(k) AS k,
 ${list("kind='entry'", "k " + order)} AS items,
 json_object_agg(substr(k,2),body) FILTER (WHERE kind='mode') AS modes,
 ${list("seq>0", recordOrder)} AS records,
 json_agg(seq ORDER BY ${recordOrder}) FILTER (WHERE seq>0) AS seqs FROM page) p
WHERE u.id=$1::int`,
    after === undefined ? args : [...args, after],
  );
  return {
    rev: row.rev,
    items: JSON.parse(row.items) as Page["items"],
    modes: row.modes ?? {},
    records: JSON.parse(row.records) as Page["records"],
    seqs: row.seqs ?? [],
    last: row.last,
  };
}
