import { day, plain } from "../contracts/checks.ts";
import type { Query } from "../db/database.ts";
import type { Answer } from "../http.ts";
import type { RestoreResult } from "../contracts/reporting.ts";

// Keyset reads keep one upload in memory. The caller holds a repeatable-read snapshot.
export async function* archiveParts(query: Query, owner: string) {
  yield '{"version":2,"format":"deeksha"}\n';
  for (const table of ["media", "photos"]) {
    const columns = table === "media" ? "name,type" : "small";
    let after = "";
    for (;;) {
      const [file] = await query<{
        id: string;
        name?: string;
        type?: string;
        small?: Uint8Array;
        bytes: Uint8Array;
      }>(
        `SELECT id,${columns},bytes FROM ${table} WHERE owner=$1 AND id>$2 ORDER BY id LIMIT 1`,
        [owner, after],
      );
      if (!file) break;
      after = file.id;
      const metadata = file.small
        ? { photo: file.id, small: Buffer.from(file.small).toString("base64") }
        : { media: file.id, name: file.name, type: file.type };
      yield (
        JSON.stringify({
          ...metadata,
          bytes: Buffer.from(file.bytes).toString("base64"),
        }) + "\n"
      );
    }
  }
  for (const [table, key, fields] of [
    ["garmin_days", "day", "day,metrics,checked"],
    ["garmin_activities", "external_id", "day,external_id,summary"],
  ]) {
    let after = "";
    for (;;) {
      const recovery = await query<Record<string, string>>(
        `SELECT ${fields} FROM ${table} WHERE owner=$1 AND ${key}>$2 ORDER BY ${key} LIMIT 100`,
        [owner, after],
      );
      if (!recovery.length) break;
      yield JSON.stringify({ recovery }) + "\n";
      after = recovery[recovery.length - 1][key];
    }
  }
}

function validReading(r: unknown) {
  if (!plain(r) || !day(r.day)) return false;
  if ("metrics" in r)
    return (
      plain(r.metrics) &&
      !("external_id" in r) &&
      typeof r.checked === "string" &&
      Number.isFinite(Date.parse(r.checked)) &&
      Object.entries(r.metrics).every(
        ([key, n]) =>
          /^[a-zA-Z]{2,40}$/.test(key) &&
          !["day", "checked", "activities", "constructor"].includes(key) &&
          (n === null ||
            (key === "hrvStatus"
              ? typeof n === "string" && n.length <= 40
              : typeof n === "number" && Number.isFinite(n))),
      )
    );
  const s = r.summary;
  return (
    typeof r.external_id === "string" &&
    !!r.external_id.trim() &&
    r.external_id.length <= 128 &&
    plain(s) &&
    typeof s.type === "string" &&
    s.type.length <= 60 &&
    ["minutes", "km", "avgHr"].every(
      (key) =>
        s[key] === null ||
        (typeof s[key] === "number" && Number.isFinite(s[key]) && s[key] >= 0),
    )
  );
}

// Restoring a private archive only fills gaps. An ongoing Garmin sync wins collisions.
export async function restoreRecovery(
  query: Query,
  owner: string,
  rev: unknown,
  apply: unknown,
  rows: unknown,
): Promise<Answer<RestoreResult>> {
  if (
    typeof apply !== "boolean" ||
    !Number.isSafeInteger(rev) ||
    !Array.isArray(rows) ||
    !rows.length ||
    rows.length > 100 ||
    !rows.every(validReading)
  )
    return [400];
  const [result] = await query<{ rev: number; added: number }>(
    `WITH target AS (SELECT id,rev FROM users WHERE id=$1 AND rev=$2 FOR UPDATE),
 input AS (SELECT * FROM jsonb_to_recordset($3::jsonb) x(day text, metrics jsonb, checked timestamptz, external_id text,summary jsonb)),
 missing AS (SELECT * FROM input i WHERE CASE WHEN metrics IS NOT NULL THEN NOT EXISTS(SELECT 1 FROM garmin_days d WHERE d.owner=$1 AND d.day=i.day)
 ELSE NOT EXISTS(SELECT 1 FROM garmin_activities a WHERE a.owner=$1 AND a.external_id=i.external_id) END),
 days AS (INSERT INTO garmin_days(owner,day,metrics,checked) SELECT id,day,metrics,checked FROM target,missing WHERE $4::text='true' AND metrics IS NOT NULL ON CONFLICT DO NOTHING RETURNING 1),
 activities AS (INSERT INTO garmin_activities(owner,day,external_id,summary) SELECT id,day,external_id,summary FROM target,missing WHERE $4::text='true' AND metrics IS NULL ON CONFLICT DO NOTHING RETURNING 1)
 SELECT rev, (CASE WHEN $4::text='true' THEN (SELECT count(*) FROM days)+(SELECT count(*) FROM activities) ELSE (SELECT count(*) FROM missing) END)::int AS added FROM target`,
    [owner, String(rev), JSON.stringify(rows), String(apply)],
  );
  if (!result) return [409];
  return [200, { ...result, skipped: rows.length - result.added }];
}
