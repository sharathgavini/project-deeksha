// A daily note from an assistant: it reads one small digest with every figure
// worked out, and sends one short text back. Both need the "note" permission.
import { day, plain, text as textOf } from "../contracts/checks.ts";
import { noteLength, type DailyNote } from "../contracts/dailyNote.ts";
import { monday, shift, today as indiaToday } from "../dates.ts";
import type { Query } from "../db/database.ts";
import { cyclingPattern } from "../health/garmin.ts";
import type { Routes } from "../http.ts";

// A table of its own, so that a note can never stand in for a record.
export const dailyNoteSchema = [
  "CREATE TABLE IF NOT EXISTS daily_notes(owner int NOT NULL REFERENCES users(id),day text NOT NULL,body text NOT NULL,source text NOT NULL,written timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(owner,day))",
];

// The figures of some days. What nobody logged is null and never zero. No
// title, note or other text of the person is among them. A ride or a night that
// was logged by hand wins over the one of Garmin, as in Progress.
const figures = `WITH live AS (
 SELECT kind,parent,body,body->>'day' AS day FROM records
 WHERE owner=$1::int AND NOT archived AND body->>'day' BETWEEN $2 AND $3
), rides AS (
 SELECT day,(body->>'km')::numeric AS km,(body->>'minutes')::numeric AS minutes FROM live WHERE kind='ride'
 UNION ALL
 SELECT a.day,(a.summary->>'km')::numeric,(a.summary->>'minutes')::numeric FROM garmin_activities a
 WHERE a.owner=$1::int AND a.day BETWEEN $2 AND $3 AND lower(a.summary->>'type') ~ '${cyclingPattern}'
 AND NOT EXISTS (SELECT 1 FROM live l WHERE l.kind='ride' AND l.day=a.day)
), nights AS (
 SELECT (body->>'minutes')::numeric AS minutes FROM live WHERE kind='sleep'
 UNION ALL
 SELECT (g.metrics->>'sleepMinutes')::numeric FROM garmin_days g
 WHERE g.owner=$1::int AND g.day BETWEEN $2 AND $3 AND (g.metrics->>'sleepMinutes')::numeric>0
 AND NOT EXISTS (SELECT 1 FROM live l WHERE l.kind='sleep' AND l.day=g.day)
), trained AS (
 SELECT DISTINCT l.day,coalesce(s.step->>'category',i.body->>'category') AS category
 FROM live l JOIN records p ON p.owner=$1::int AND p.kind='plan' AND p.id=l.parent
 CROSS JOIN LATERAL jsonb_array_elements(p.body->'steps') AS s(step)
 LEFT JOIN records i ON i.owner=$1::int AND i.kind='library' AND i.id=s.step->>'item'
 WHERE l.kind='progress' AND l.body->>'state' IN ('Done','Partial') AND s.step->>'key'=l.body->>'step'
), blocks AS (
 SELECT area,status,timing FROM entries WHERE owner=$1::int AND removed IS NULL AND day BETWEEN $2 AND $3
)
SELECT
 (SELECT count(*) FROM blocks)::int AS "blocksPlanned",
 (SELECT count(*) FROM blocks WHERE status='Done')::int AS "blocksDone",
 (SELECT count(*) FROM blocks WHERE status='Skipped')::int AS "blocksSkipped",
 (SELECT nullif(count(*),0) FROM rides)::int AS rides,
 (SELECT round(sum(km),1) FROM rides)::float8 AS "rideKm",
 (SELECT round(sum(minutes)) FROM rides)::float8 AS "rideMinutes",
 (SELECT nullif(count(*),0) FROM trained WHERE category='Gym')::int AS "gymDays",
 (SELECT nullif(count(*),0) FROM trained WHERE category='Rehab')::int AS "rehabDays",
 (SELECT nullif(count(*),0) FROM nights)::int AS "nightsLogged",
 (SELECT round(avg(minutes)) FROM nights)::float8 AS "sleepMinutesPerNight",
 (SELECT round(avg((body->>'kg')::numeric),1) FROM live WHERE kind='checkin')::float8 AS "weightKg",
 (SELECT nullif(count(DISTINCT day),0) FROM live WHERE kind='food')::int AS "foodDays",
 (SELECT nullif(count(*),0) FROM live WHERE kind='log' AND body->>'type'='Recall')::int AS recalls,
 (SELECT nullif(count(*),0) FROM live WHERE kind='log' AND body->>'type'='Recall' AND body->>'passed'='true')::int AS "recallsPassed",
 (SELECT sum((timing->>'actual')::numeric) FROM blocks WHERE timing->>'focused'='true')::float8 AS "focusMinutes",
 (SELECT sum((timing->>'actual')::numeric) FROM blocks WHERE area='Create')::float8 AS "createMinutes",
 (SELECT count(*) FROM day_modes WHERE owner=$1::int AND day BETWEEN $2 AND $3 AND mode='Minimum')::int AS "minimumDays",
 (SELECT count(*) FROM day_modes WHERE owner=$1::int AND day BETWEEN $2 AND $3 AND mode='Recovery')::int AS "recoveryDays"`;
const openGoals = `SELECT body->>'metric' AS metric,body->'start' AS start,body->'target' AS target,body->>'due' AS due
 FROM records WHERE owner=$1::int AND kind='milestone' AND NOT archived AND body->>'due'>=$2 ORDER BY due,seq LIMIT 12`;

const tool = (
  name: string,
  description: string,
  properties: object,
  readOnlyHint: boolean,
) => ({
  name,
  description,
  inputSchema: {
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  },
  annotations: {
    readOnlyHint,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
});
export const noteTools = [
  tool(
    "get_daily_digest",
    "Read one small digest: today, this week so far and the same weekdays of last week, with every figure already worked out. Null means not logged, never zero. Use these figures as they are and do no sums.",
    {},
    true,
  ),
  tool(
    "save_daily_note",
    `Save one short note about the day for the owner to read in Progress. Use the day of the digest. At most ${noteLength} characters of plain text: what stands out and one suggestion. It replaces the note of that day and changes nothing else. Write only what the digest shows.`,
    {
      day: { type: "string", description: "YYYY-MM-DD, as in the digest" },
      text: { type: "string", maxLength: noteLength },
    },
    false,
  ),
];

export async function noteCall(
  query: Query,
  owner: string,
  grant: string,
  name: string,
  args: unknown,
  today = indiaToday,
): Promise<[200, unknown] | [400 | 403]> {
  if (!plain(args)) return [400];
  const now = today();
  if (name === "get_daily_digest") {
    if (Object.keys(args).length) return [400];
    const from = monday(now);
    const sum = async (a: string, b: string) =>
      (await query(figures, [owner, a, b]))[0];
    return [
      200,
      {
        day: now,
        today: await sum(now, now),
        week: { from, to: now, ...(await sum(from, now)) },
        lastWeekSameDays: {
          from: shift(from, -7),
          to: shift(now, -7),
          ...(await sum(shift(from, -7), shift(now, -7))),
        },
        goals: await query(openGoals, [owner, now]),
      },
    ];
  }
  const { day: date, text } = args;
  if (
    Object.keys(args).length !== 2 ||
    // A run just after midnight is still about the day before.
    (date !== now && date !== shift(now, -1)) ||
    typeof text !== "string" ||
    !text.trim() ||
    !textOf(noteLength)(text.trim())
  )
    return [400];
  // The permission is read again in the statement that writes.
  const [saved] = await query<{ day: string }>(
    `INSERT INTO daily_notes(owner,day,body,source)
 SELECT k.owner,$3,$4,left(coalesce((SELECT c.name FROM oauth_tokens t JOIN oauth_clients c ON c.id=t.client_id WHERE t.grant_id=k.id LIMIT 1),'Assistant'),60)
 FROM access_keys k WHERE k.owner=$1::int AND k.id=$2 AND k.expires>now() AND k.scopes ? 'note'
 ON CONFLICT(owner,day) DO UPDATE SET body=excluded.body,source=excluded.source,written=now() RETURNING day`,
    [owner, grant, String(date), text.trim()],
  );
  return saved ? [200, { saved: true, day: saved.day }] : [403];
}

// Only the signed-in person sees and removes notes.
export function dailyNoteRoute(query: Query): Routes<"dailyNote">["dailyNote"] {
  return async (owner, input) => {
    if (Object.keys(input).length === 1 && day(input.remove)) {
      await query("DELETE FROM daily_notes WHERE owner=$1::int AND day=$2", [
        owner,
        String(input.remove),
      ]);
      return [200, { note: null }];
    }
    const { from, to } = input;
    if (Object.keys(input).length !== 2 || !day(from) || !day(to)) return [400];
    const [note] = await query<DailyNote>(
      "SELECT day,body AS text,source,written FROM daily_notes WHERE owner=$1::int AND day BETWEEN $2 AND $3 ORDER BY day DESC LIMIT 1",
      [owner, String(from), String(to)],
    );
    return [200, { note: note ?? null }];
  };
}
