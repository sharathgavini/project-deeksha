// Exercises over all the years. A log counts as in web/features/health/
// sessions.ts: it was done at least in part and is not archived, and its step
// still stands in its plan, whether or not the plan was replaced. One block on
// one day is one session.
import type { Category } from "./contracts/exercises.ts";
import type { ExerciseLog, ExerciseSummary } from "./contracts/history.ts";
import type { Query } from "./database.ts";
import { recordText } from "./rows.ts";

const done = "NOT r.archived AND r.body->>'state' IN ('Done','Partial')";
// Plans saved before steps carried a category look it up. A blank one stands.
const category = "COALESCE(s.step->>'category',l.body->>'category','')";
const library =
  "LEFT JOIN records l ON l.owner=$1::int AND l.kind='library' AND l.id=s.step->>'item'";

// `place` goes from the latest log back. The latest log of an exercise and the
// first one of another session are the two that Health compares.
// Each log looks up its own plan. A join with all steps is slow right after an
// import, when PostgreSQL has no statistics yet.
const summaries = `WITH logs AS MATERIALIZED (
 SELECT s.step->>'item' AS item,s.step->>'title' AS title,r.id,(r.body->>'step')::int AS step,r.body->>'day' AS day,(p.body->>'entry')||'|'||(r.body->>'day') AS session,
 jsonb_path_exists(r.body,'$.sets[*].load ? (@ != null)') AS loaded,
 row_number() OVER (ORDER BY r.body->>'day' DESC,r.seq DESC) AS place
 FROM records r CROSS JOIN LATERAL (SELECT body FROM records WHERE owner=$1::int AND kind='plan' AND id=r.parent LIMIT 1) p
 CROSS JOIN LATERAL jsonb_array_elements(p.body->'steps') AS s(step) ${library}
 WHERE r.owner=$1::int AND r.kind='progress' AND ${done} AND s.step->>'key'=r.body->>'step' AND ${category}=$2
), firsts AS (
 SELECT DISTINCT ON (item) item,title,id,step,day,session,place FROM logs ORDER BY item,place
), befores AS (
 SELECT DISTINCT ON (o.item) o.item,o.id FROM logs o JOIN firsts f ON f.item=o.item AND f.session<>o.session ORDER BY o.item,o.place
), counts AS (
 SELECT item,count(DISTINCT session)::int AS sessions,bool_or(loaded) AS loaded FROM logs GROUP BY item
) SELECT f.item,COALESCE(l.body->>'title',f.title) AS title,c.sessions,c.loaded,${recordText("a")}::json AS last,
CASE WHEN b.id IS NOT NULL THEN ${recordText("b")}::json END AS before
FROM firsts f JOIN counts c ON c.item=f.item JOIN records a ON a.owner=$1::int AND a.kind='progress' AND a.id=f.id
LEFT JOIN befores x ON x.item=f.item LEFT JOIN records b ON b.owner=$1::int AND b.kind='progress' AND b.id=x.id
LEFT JOIN records l ON l.owner=$1::int AND l.kind='library' AND l.id=f.item
ORDER BY f.day DESC,f.step,f.place`;

export async function exerciseList(
  query: Query,
  owner: string,
  chosen: Category,
) {
  const [row] = await query<{ rev: number; exercises: ExerciseSummary[] }>(
    `SELECT u.rev,(SELECT COALESCE(json_agg(e),'[]') FROM (${summaries}) e) AS exercises FROM users u WHERE u.id=$1::int`,
    [owner, chosen],
  );
  return row;
}

// Logs in one answer, and the rest of the day of the last one.
const logsAtOnce = 60;
export type ExerciseSearch = {
  item: string;
  category?: Category;
  until?: string;
  before?: string;
  log?: string;
};
export async function exerciseLogs(
  query: Query,
  owner: string,
  search: ExerciseSearch,
) {
  const args = [owner, search.item];
  const given = (value: string) => "$" + args.push(value);
  const { category: chosen, until, before, log } = search;
  const conditions = [
    until === undefined ? "" : `AND r.body->>'day'<=${given(until)}`,
    before === undefined ? "" : `AND r.body->>'day'<${given(before)}`,
    chosen === undefined ? "" : `AND ${category}=${given(chosen)}`,
  ].join(" ");
  const select = (which: string) => `SELECT r.id,r.seq,r.body->>'day' AS day,
 p.body->>'entry' AS entry,s.step->>'title' AS title,${category} AS category
 FROM records r JOIN records p ON p.owner=$1::int AND p.kind='plan' AND p.id=r.parent
 CROSS JOIN LATERAL jsonb_array_elements(p.body->'steps') AS s(step) ${library}
 WHERE r.owner=$1::int AND r.kind='progress' AND s.step->>'key'=r.body->>'step' AND s.step->>'item'=$2 AND ${which}`;
  // The latest logs, in whole days. The rest is only looked for.
  const [row] = await query<{
    rev: number;
    logs: ExerciseLog[];
    more: boolean;
  }>(
    `WITH found AS MATERIALIZED (
 ${select(`${done} ${conditions}`)} ORDER BY r.body->>'day' DESC FETCH FIRST ${logsAtOnce} ROWS WITH TIES
), answer AS (
 SELECT * FROM found
 ${log === undefined ? "" : `UNION ${select("r.id=" + given(log))}`}
) SELECT u.rev,(SELECT COALESCE(json_agg(json_build_object('log',${recordText("r")}::json,'seq',a.seq,'entry',a.entry,'title',a.title,'category',a.category) ORDER BY a.day DESC,a.seq DESC),'[]')
 FROM answer a JOIN records r ON r.owner=$1::int AND r.kind='progress' AND r.id=a.id) AS logs,
EXISTS(${select(`${done} ${conditions} AND r.body->>'day'<(SELECT min(day) FROM found)`)}) AS more
FROM users u WHERE u.id=$1::int`,
    args,
  );
  return row;
}
