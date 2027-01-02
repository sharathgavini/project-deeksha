import { plain, day } from "../contracts/checks.ts";
import type { GarminCyclingDay, RecoveryDay } from "../contracts/garmin.ts";
import { shift } from "../dates.ts";
import type { Query } from "../db/database.ts";
import type { Routes } from "../http.ts";

export const garminSchema = [
  "CREATE TABLE IF NOT EXISTS garmin_days(owner int REFERENCES users(id),day text NOT NULL,metrics jsonb NOT NULL,checked timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(owner,day))",
  "CREATE TABLE IF NOT EXISTS garmin_activities(owner int REFERENCES users(id),external_id text NOT NULL,day text NOT NULL,summary jsonb NOT NULL,PRIMARY KEY(owner,external_id))",
  "CREATE INDEX IF NOT EXISTS garmin_activity_days ON garmin_activities(owner,day)",
];
const value = (v: unknown, max: number, unit = 1) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max
    ? Math.round((v / unit) * 100) / 100
    : null;
function normalize(r: unknown) {
  if (!plain(r) || !day(r.date) || r.error) throw Error("Invalid recovery day");
  const sleep = plain(r.sleep) ? r.sleep : {},
    sleepNeed = plain(sleep.sleep_need) ? sleep.sleep_need : {},
    hrv = plain(r.hrv) ? r.hrv : {},
    bb = plain(r.body_battery) ? r.body_battery : {},
    stress = plain(r.stress) ? r.stress : {};
  const label = (v: unknown) =>
    typeof v === "string" && v.trim() ? v.trim().slice(0, 40) : null;
  return {
    day: r.date,
    metrics: {
      sleepMinutes: value(sleep?.sleep_duration_seconds, 86400, 60),
      sleepScore: value(sleep?.sleep_score, 100),
      hrv: value(hrv?.avg_overnight_hrv ?? hrv?.last_night_avg, 1000),
      battery: value(
        bb?.body_battery_high ??
          bb?.max_body_battery ??
          bb?.high ??
          bb?.body_battery,
        100,
      ),
      restingHr: value(r.resting_hr, 300),
      stress: value(r.avg_stress, 100),
      readiness: value(r.training_readiness, 100),
      recoveryHours: value(r.recovery_hours, 1000),
      acuteLoad: value(r.acute_load, 100000),
      deepMinutes: value(sleep?.deep_sleep_seconds, 86400, 60),
      lightMinutes: value(sleep?.light_sleep_seconds, 86400, 60),
      remMinutes: value(sleep?.rem_sleep_seconds, 86400, 60),
      awakeMinutes: value(sleep?.awake_sleep_seconds, 86400, 60),
      napMinutes: value(sleep?.nap_time_seconds, 86400, 60),
      sleepNeedMinutes: value(sleepNeed?.actual, 1440),
      sleepNeedBaselineMinutes: value(sleepNeed?.baseline, 1440),
      sleepStress: value(sleep?.avg_sleep_stress, 100),
      sleepAvgHr: value(sleep?.avg_heart_rate, 300),
      avgSpo2: value(sleep?.avg_spo2, 100),
      lowestSpo2: value(sleep?.lowest_spo2, 100),
      avgRespiration: value(sleep?.avg_respiration, 100),
      batteryChange:
        typeof sleep?.body_battery_change === "number" &&
        Number.isFinite(sleep.body_battery_change) &&
        Math.abs(sleep.body_battery_change) <= 100
          ? Math.round(sleep.body_battery_change)
          : null,
      hrvWeeklyAvg: value(hrv?.weekly_avg, 1000),
      hrvHigh: value(hrv?.last_night_5min_high, 1000),
      hrvMin: value(hrv?.min_hrv, 1000),
      hrvMax: value(hrv?.max_hrv, 1000),
      hrvStatus: label(hrv?.hrv_status),
      batteryLow: value(bb?.low, 100),
      batteryMorning: value(bb?.morning, 100),
      batteryEvening: value(bb?.evening, 100),
      maxStress: value(stress?.max_stress, 100),
    },
  };
}
// A single statement binds the destination and merges both streams. Empty
// archive days must not erase previous readings. Activity IDs survive date corrections.
export async function saveGarmin(
  q: Query,
  owner: string,
  name: string,
  input: unknown,
) {
  if (
    !plain(input) ||
    !Array.isArray(input.days) ||
    !input.days.length ||
    input.days.length > 14 ||
    !Array.isArray(input.activities) ||
    input.activities.length > 500
  )
    throw Error("Invalid archive window");
  const days = input.days.map(normalize);
  const dates = new Set(days.map((d) => d.day));
  if (dates.size !== days.length) throw Error("Duplicate day");
  const acts = new Map();
  for (const a of input.activities) {
    if (
      !plain(a) ||
      !["string", "number"].includes(typeof a.id) ||
      !String(a.id).trim() ||
      String(a.id).length > 128 ||
      typeof a.date !== "string" ||
      !dates.has(a.date.slice(0, 10))
    )
      throw Error("Invalid activity");
    const type = typeof a.type === "string" ? a.type.slice(0, 60) : "Activity";
    acts.set(String(a.id), {
      id: String(a.id),
      day: a.date.slice(0, 10),
      summary: {
        type,
        minutes: value(a.duration_seconds, 604800, 60),
        km: value(a.distance_meters, 10000000, 1000),
        avgHr: value(a.avg_hr, 300),
      },
    });
  }
  const saved = await q(
    `WITH target AS (SELECT id FROM users WHERE id=$1 AND name=$2),
activities AS (
INSERT INTO garmin_activities(owner,external_id,day,summary)
SELECT t.id,a.id,a.day,a.summary FROM target t CROSS JOIN jsonb_to_recordset($4::jsonb) AS a(id text,day text,summary jsonb)
ON CONFLICT(owner,external_id) DO UPDATE SET day=excluded.day,summary=excluded.summary)
INSERT INTO garmin_days(owner,day,metrics)
SELECT t.id,d.day,d.metrics FROM target t CROSS JOIN jsonb_to_recordset($3::jsonb) AS d(day text,metrics jsonb)
ON CONFLICT(owner,day) DO UPDATE SET metrics=garmin_days.metrics || jsonb_strip_nulls(excluded.metrics),checked=now()
RETURNING day`,
    [owner, name, JSON.stringify(days), JSON.stringify([...acts.values()])],
  );
  if (!saved.length) throw Error("Account mismatch");
  return { days: saved.length, activities: acts.size };
}

export const garminRange = `SELECT g.day,g.checked,g.metrics,ARRAY(SELECT a.summary FROM garmin_activities a WHERE a.owner=g.owner AND a.day=g.day ORDER BY external_id LIMIT 50) AS activities FROM garmin_days g WHERE g.owner=$1 AND g.day BETWEEN $2 AND $3 ORDER BY g.day DESC`;
// What Garmin calls a ride.
export const cyclingPattern = "(cycl|biking|bike|ride)";
export const garminCyclingRange = `SELECT day,
  ROUND(SUM(CASE WHEN summary->>'km' IS NOT NULL THEN (summary->>'km')::numeric ELSE 0 END)::numeric, 2)::float8 AS km,
  ROUND(SUM(CASE WHEN summary->>'minutes' IS NOT NULL THEN (summary->>'minutes')::numeric ELSE 0 END)::numeric, 2)::float8 AS minutes,
  COUNT(*)::int AS count
FROM garmin_activities
WHERE owner=$1 AND day BETWEEN $2 AND $3
  AND LOWER(summary->>'type') ~ $4
GROUP BY day
ORDER BY day ASC`;
export function garminCyclingRoute(
  q: Query,
): Routes<"garminCycling">["garminCycling"] {
  return async (owner, b) => {
    const keys = Object.keys(b);
    const sport = b.sport ?? "cycling";
    if (
      keys.length < 2 ||
      keys.length > 3 ||
      (b.sport !== undefined && sport !== "cycling" && sport !== "strength") ||
      typeof b.start !== "string" ||
      typeof b.end !== "string" ||
      !day(b.start) ||
      !day(b.end) ||
      b.start < "2000-01-01" ||
      b.end < b.start ||
      b.start < shift(b.end, -400)
    )
      return [400];
    const pattern =
      sport === "strength"
        ? "(strength|gym|weight|lift|workout|training)"
        : cyclingPattern;
    const rows = await q<GarminCyclingDay>(garminCyclingRange, [
      owner,
      b.start,
      b.end,
      pattern,
    ]);
    return [
      200,
      {
        days: rows.map((r) => ({
          day: r.day,
          km: r.km && r.km > 0 ? r.km : null,
          minutes: r.minutes && r.minutes > 0 ? r.minutes : null,
          count: Number(r.count) || 1,
        })),
      },
    ];
  };
}
export function garminRoute(q: Query): Routes<"garmin">["garmin"] {
  return async (owner, b) => {
    if (
      Object.keys(b).length !== 1 ||
      typeof b.end !== "string" ||
      !day(b.end) ||
      b.end < "2000-01-01"
    )
      return [400];
    const days = await q<{
      day: string;
      checked: string;
      metrics: Omit<RecoveryDay, "day" | "checked" | "activities">;
      activities: RecoveryDay["activities"];
    }>(garminRange, [owner, shift(b.end, -6), b.end]);
    return [
      200,
      { days: days.map(({ metrics, ...rest }) => ({ ...rest, ...metrics })) },
    ];
  };
}
