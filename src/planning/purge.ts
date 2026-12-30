import type { Query } from "../db/database.ts";
import type { Routes } from "../http.ts";

// Every write depends on the same revision gate. Even archived plans own
// their step logs. Independent observations survive without their block.
const purge = `WITH changed AS (
 UPDATE users SET rev=rev+1 WHERE id=$1 AND rev=$2 AND EXISTS
 (SELECT 1 FROM entries WHERE owner=$1 AND id=$3 AND removed IS NOT NULL)
 RETURNING id,rev
), attachments AS (
 DELETE FROM records r USING changed c WHERE r.owner=c.id AND (
  (r.kind IN ('plan','study','prep','rideTarget') AND r.body->>'entry'=$3)
  OR (r.kind='progress' AND r.parent IN (
   SELECT id FROM records WHERE owner=c.id AND kind='plan' AND body->>'entry'=$3)))
), observations AS (
 UPDATE records r SET body=r.body || '{"entry":""}'::jsonb FROM changed c
 WHERE r.owner=c.id AND r.kind IN ('ride','symptom') AND r.body->>'entry'=$3
), sessions AS (
 UPDATE records r SET body=r.body || jsonb_build_object(
 'sessions',(r.body->'sessions')-$3::text,'away',(r.body->'away')-$3::text)
 FROM changed c WHERE r.owner=c.id AND r.kind='studyPlan'
 AND (r.body->'sessions' ? $3 OR r.body->'away' ? $3)
), calendar AS (
 DELETE FROM calendar_events e USING changed c WHERE e.owner=c.id AND e.entry=$3
), moves AS (
 DELETE FROM move_requests m USING changed c,access_keys k
 WHERE k.owner=c.id AND k.id=m.grant_id AND m.change->>'entry'=$3
), proposals AS (
 DELETE FROM week_requests w USING changed c,access_keys k
 WHERE k.owner=c.id AND k.id=w.grant_id AND w.plan->'items' @> jsonb_build_array(jsonb_build_object('id',$3::text))
), removed AS (
 DELETE FROM entries e USING changed c WHERE e.owner=c.id AND e.id=$3
)
SELECT rev FROM changed`;

export function purgeRoute(query: Query): Routes<"purge">["purge"] {
  return async (owner, b) => {
    if (
      Object.keys(b).length !== 2 ||
      typeof b.id !== "string" ||
      !b.id.trim() ||
      b.id.includes("\0") ||
      !Number.isSafeInteger(b.rev) ||
      Number(b.rev) < 0
    )
      return [400];
    const [result] = await query<{ rev: number }>(purge, [
      owner,
      String(b.rev),
      b.id,
    ]);
    return result ? [200, result] : [409];
  };
}
