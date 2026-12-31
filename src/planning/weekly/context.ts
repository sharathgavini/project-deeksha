import { garminRange } from "../../health/garmin.ts";
import type { Query } from "../../db/database.ts";

// Each tool reads one consistent snapshot, including the revision that must
// accompany a proposal. Only these projections leave the account. Never
// serialize full record bodies, which also carry private notes and file IDs.
const modes =
  "SELECT day,mode FROM day_modes WHERE owner=$1 AND day BETWEEN $2 AND $3 ORDER BY day";
const entries = `SELECT left(id,256) AS id,day,at_time AS time,timing->'minutes' AS minutes,
area,status,left(title,200) AS title FROM entries WHERE owner=$1 AND removed IS NULL`;
const dated = `owner=$1 AND NOT archived AND body->>'day' BETWEEN $2 AND $3`;

const planning = {
  commitments: entries + " AND day BETWEEN $2 AND $3 ORDER BY day,at_time,id",
  backlog: entries + " AND status='Pending' AND day<$2 ORDER BY day DESC,id",
  modes,
  events: `SELECT kind,left(id,256) AS id,body->>'day' AS day, body->>'time' AS time,
    body->>'zone' AS zone,body->'minutes' AS minutes,
    coalesce(body->>'title',body->>'type',body->>'platform') AS title,
    body->'targets' AS targets, body->'portions' AS portions
    FROM records WHERE ${dated} AND kind IN ('round','meal','session','post','weeklyTarget')
    ORDER BY day,time,seq`,
  // Bound each kind independently so a large topic library cannot hide
  // prescriptions, recipes or goals. Older active records can be omitted.
  library: `SELECT item.* FROM (VALUES ('topic'),('recipe'),('routine'),('goal'),('milestone'),('content'),('intake'),('project')) k(kind)
    CROSS JOIN LATERAL (
      SELECT r.kind,left(r.id,256) AS id,
      jsonb_strip_nulls(jsonb_build_object('title',body->'title','area',body->'area',
      'subject',body->'subject','learned',body->'learned','minutes',body->'minutes',
      'confidence',body->'confidence','metric',body->'metric','from',body->'from',
      'due',body->'due','value',body->'value','target',body->'target',
      'servings',body->'servings','prep',body->'prep','cook',body->'cook',
      'kcal',body->'kcal','protein',body->'protein','water',body->'water')) AS details,
      row_number() over (order by seq desc) AS rank
      FROM records r WHERE r.owner=$1 AND NOT archived AND r.kind=k.kind
      AND (r.kind NOT IN ('goal','milestone') OR coalesce(body->>'due','')='' OR body->>'due'>=$2)
      ORDER BY seq DESC LIMIT 26
    ) item ORDER BY item.kind,item.rank`,
};

const progress = {
  progress: `SELECT area,status,count(*)::int AS count, sum((timing->>'actual')::int) AS "actualMinutes"
    FROM entries WHERE owner=$1 AND removed IS NULL AND day BETWEEN $2 AND $3 GROUP BY area,status ORDER BY area,status`,
  activity: `SELECT kind,body->>'day' AS day,count(*)::int AS records,
    count(*) FILTER (WHERE body->>'passed'='true')::int AS passed,
    count(*) FILTER (WHERE body->>'state'='Done')::int AS "stepsDone",
    sum((body->>'km')::numeric) AS km,sum((body->>'minutes')::int) AS minutes
    FROM records WHERE ${dated} AND kind IN ('ride','sleep','log','progress','food','session','post')
    GROUP BY kind,body->>'day' ORDER BY day,kind`,
};

const recovery = {
  garminDays: garminRange,
  modes,
  recovery: `SELECT kind,body->>'day' AS day,body->'minutes' AS minutes,
    body->'km' AS km,body->'quality' AS quality,body->'severity' AS severity
    FROM records WHERE ${dated} AND kind IN ('sleep','ride','symptom') ORDER BY day,seq`,
};

export async function context(
  query: Query,
  owner: string,
  name: string,
  start: string,
) {
  const end = new Date(Date.parse(start) + 6 * 86400000)
    .toISOString()
    .slice(0, 10);
  const sections =
    name === "get_planning_context"
      ? planning
      : name === "get_weekly_progress"
        ? progress
        : name === "get_recovery_summary"
          ? recovery
          : null;
  if (!sections) throw Error("Unknown weekly tool");
  // Only interpolate server-defined section names and SQL. One extra row
  // signals incomplete coverage. Conflict detection uses the full database.
  const columns = Object.entries(sections).map(
    ([key, sql]) =>
      `ARRAY(SELECT to_jsonb(s) FROM (${sql} LIMIT ${key === "library" ? 208 : 201}) s) AS "${key}"`,
  );
  const [row] = await query<
    { rev: number } & Record<string, Record<string, unknown>[]>
  >(`SELECT rev,${columns.join(",")} FROM users WHERE id=$1`, [
    owner,
    start,
    end,
  ]);
  if (!row) throw Error("Account unavailable");
  const truncated: string[] = [];
  const data: Record<string, unknown[]> = {};
  for (const key of Object.keys(sections)) {
    const list = row[key];
    if (key !== "library" && list.length > 200) truncated.push(key);
    data[key] = list.filter((item, index) => {
      if (key !== "library") return index < 200;
      if (Number(item.rank) <= 25) return true;
      truncated.push("library." + item.kind);
      return false;
    });
  }
  return {
    rev: row.rev,
    start,
    end,
    ...data,
    truncated,
    ...(sections === recovery ? { garmin: data.garminDays.length > 0 } : {}),
  };
}
