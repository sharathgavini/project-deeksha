// What a page starts with: the rows in use and of the last weeks, and figures
// about everything older, so that no screen has to load it to know of it.
import type { Account } from "./contracts/api.ts";
import {
  lanes,
  listed,
  type Lane,
  type Older,
  type Ref,
  type Suggested,
  type TopicLogs,
} from "./contracts/history.ts";
import { day } from "./contracts/checks.ts";
import { areas } from "./contracts/plan.ts";
import type { Data } from "./contracts/plan.ts";
import type { Query } from "./database.ts";
import { monday, shift, today } from "./dates.ts";
import type { Input } from "./http.ts";
import { openEntry } from "./planner.ts";
import { intakeLabel, intakeRow } from "./records.ts";
import {
  cursorFor,
  knownRefs,
  only,
  readCursor,
  readPage,
  recordText,
  type Cursor,
} from "./rows.ts";
import { daysOf } from "./selections.ts";

// Eight weeks with this one, which is what Progress shows.
const firstDay = () => shift(monday(today()), -49);
const older = `SELECT COALESCE((SELECT min(day) FROM entries WHERE owner=$1::int AND day<>'' AND day<$2),'') AS entry,
ARRAY(SELECT a FROM unnest($3::text[]) WITH ORDINALITY AS x(a,n) WHERE EXISTS(SELECT 1 FROM entries WHERE owner=$1::int AND area=a AND day<$2 AND NOT (${openEntry})) ORDER BY n) AS areas,
ARRAY(SELECT k FROM unnest($4::text[]) WITH ORDINALITY AS x(k,n) WHERE EXISTS(SELECT 1 FROM records WHERE owner=$1::int AND kind=k AND body->>'day'<$2) ORDER BY n) AS kinds`;
// The next recall depends on the recalls of the latest day only.
const topics = `WITH logs AS MATERIALIZED (
 SELECT id,parent,seq,body->>'type' AS type,body->>'day' AS day FROM records WHERE owner=$1::int AND kind='log' AND NOT archived
), counted AS (
 SELECT parent,count(*) FILTER (WHERE type='Attempt') AS attempts,max(day) FILTER (WHERE type='Recall') AS day FROM logs GROUP BY parent
), latest AS (
 SELECT l.parent,json_agg(${recordText("r")}::json ORDER BY l.seq) AS recalls FROM counted c JOIN logs l ON l.parent=c.parent AND l.day=c.day AND l.type='Recall'
 JOIN records r ON r.owner=$1::int AND r.kind='log' AND r.id=l.id GROUP BY l.parent
) SELECT COALESCE(json_object_agg(c.parent,json_build_object('attempts',c.attempts,'recalls',COALESCE(l.recalls,'[]'))),'{}') AS topics
FROM counted c LEFT JOIN latest l ON l.parent=c.parent`;
// The latest eight that differ in what a button to log them again says. This
// goes from one difference to the next in an index, so the thousands of rows
// that say the same cost nothing.
const suggestion = (kind: "drink" | "supplement") => {
  const rows = `FROM records WHERE owner=$1::int AND kind='${kind}' AND ${intakeRow}`;
  return `(
 WITH RECURSIVE different(label) AS (
  (SELECT ${intakeLabel} ${rows} ORDER BY 1 LIMIT 1)
  UNION ALL SELECT (SELECT ${intakeLabel} ${rows} AND ${intakeLabel}>d.label ORDER BY 1 LIMIT 1) FROM different d WHERE d.label IS NOT NULL
 ), latest AS (
  SELECT r.* FROM different d CROSS JOIN LATERAL (
   SELECT *,body->>'day' AS day ${rows} AND ${intakeLabel}=d.label ORDER BY body->>'day' DESC,seq DESC LIMIT 1
  ) r ORDER BY r.day DESC,r.seq DESC LIMIT 8
 ) SELECT COALESCE(json_agg(${recordText("r")}::json ORDER BY r.day DESC,r.seq DESC),'[]') FROM latest r)`;
};
const suggested = `SELECT ${suggestion("drink")} AS drinks,${suggestion("supplement")} AS supplements,
ARRAY(SELECT body->>'area' FROM records WHERE owner=$1::int AND kind='symptom' GROUP BY 1 ORDER BY min(seq)) AS "bodyParts"`;
const templates =
  "SELECT COALESCE(json_object_agg(name,slots),'{}') AS templates FROM routine_templates WHERE owner=$1::int";

type Request = { from: string; keep: Ref[]; cursor?: Cursor; asked: unknown };
// Undefined when anything in it is not as it should be.
export function readRequest(b: Input): Request | undefined {
  const { from, keep = [], after } = b;
  if (!only(b, "from", "keep", "after")) return;
  if (from !== undefined && !day(from)) return;
  if (!knownRefs(keep)) return;
  const asked = ["read", from ?? "", keep];
  if (after === undefined)
    return { from: (from as string) ?? firstDay(), keep, asked };
  const cursor = readCursor(asked, after, /^[abc]/);
  // Without a day in the request, the first page may have been read on another
  // one.
  if (!cursor || !day(cursor.from) || cursor.from !== (from ?? cursor.from))
    return;
  return { from: cursor.from, keep, cursor, asked };
}

export type AccountRows = Pick<
  Account,
  | "rev"
  | "data"
  | "records"
  | "seqs"
  | "from"
  | "next"
  | "older"
  | "topics"
  | "suggested"
>;
// `rev` is read with the rows and before the figures. A change that lands in
// between leaves an older `rev` with newer figures, so the next save is refused
// and the page reads again. The other way round, a page would believe it is up
// to date.
export async function readAccount(
  query: Query,
  owner: string,
  { from, keep, cursor, asked }: Request,
): Promise<AccountRows> {
  const all = Object.keys(lanes) as Lane[];
  const { rev, items, modes, records, seqs, last } = await readPage(
    query,
    daysOf(owner, all, from, undefined, keep),
    cursor?.k,
  );
  const first = !cursor;
  const about = async <T>(sql: string, args: string[] = []) =>
    (await query<T>(sql, [owner, ...args]))[0];
  const list = (names: readonly string[]) => `{${names.join(",")}}`;
  const saved = first
    ? await about<Pick<Data, "templates">>(templates)
    : { templates: {} };
  return {
    rev,
    data: rev > 0 ? { items, modes, ...saved } : null,
    records,
    seqs,
    from,
    next: last === null ? null : cursorFor(asked, { from, k: last }),
    older: first
      ? await about<Older>(older, [from, list(areas), list(listed)])
      : { entry: "", areas: [], kinds: [] },
    topics: first
      ? (await about<{ topics: Record<string, TopicLogs> }>(topics)).topics
      : {},
    suggested: first
      ? await about<Suggested>(suggested)
      : { drinks: [], supplements: [], bodyParts: [] },
  };
}
