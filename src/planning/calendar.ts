import { randomBytes, createHash } from "node:crypto";
import { day, plain, clock, minutes, named } from "../contracts/checks.ts";
import type { Routes } from "../http.ts";
import type { Query } from "../db/database.ts";

export const calendarSchema = [
  "CREATE TABLE IF NOT EXISTS personal_calendars(owner int PRIMARY KEY REFERENCES users(id), calendar text NOT NULL)",
  "CREATE TABLE IF NOT EXISTS calendar_events(owner int REFERENCES users(id), entry text, event text NOT NULL, baseline jsonb NOT NULL, PRIMARY KEY(owner,entry))",
];
export const scope = "https://www.googleapis.com/auth/calendar.app.created";
const base = "https://www.googleapis.com/calendar/v3/calendars";
type Slot = {
  title: string;
  day: string;
  time: string;
  duration: number;
  cancelled: boolean;
  alert: number | null;
};
type Link = { event: string; baseline: Slot };
type Client = { id: string; secret: string };
const same = (a: Slot, b: Slot) =>
  Object.keys(a).every((k) => a[k as keyof Slot] === b[k as keyof Slot]);
const minute = 60_000;
// Deeksha uses India local time. Derive the date too, so a late session may end tomorrow.
function india(date: number) {
  return new Date(date + 330 * minute).toISOString().slice(0, 16);
}
function eventBody(slot: Slot, guest?: string) {
  const start = slot.day + "T" + slot.time + ":00+05:30";
  return {
    summary: slot.title,
    start: { dateTime: start, timeZone: "Asia/Kolkata" },
    end: {
      dateTime: new Date(
        Date.parse(start) + slot.duration * minute,
      ).toISOString(),
      timeZone: "Asia/Kolkata",
    },
    reminders: {
      useDefault: false,
      overrides:
        slot.alert === null ? [] : [{ method: "popup", minutes: slot.alert }],
    },
    ...(guest ? { attendees: [{ email: guest }] } : {}),
  };
}
function fromEvent(
  data: Record<string, unknown>,
  baseline: Slot,
): Slot | undefined {
  if (data.status === "cancelled") return { ...baseline, cancelled: true };
  if (
    !plain(data.start) ||
    !plain(data.end) ||
    typeof data.start.dateTime !== "string" ||
    typeof data.end.dateTime !== "string" ||
    typeof data.summary !== "string" ||
    !named(data.summary)
  )
    return;
  const start = Date.parse(data.start.dateTime),
    end = Date.parse(data.end.dateTime);
  const duration = (end - start) / minute;
  if (!minutes(duration)) return;
  const [date, time] = india(start).split("T");
  if (!day(date) || !clock(time)) return;
  const reminders = plain(data.reminders) ? data.reminders.overrides : null;
  const alert = Array.isArray(reminders)
    ? (reminders.find((r) => r?.method === "popup")?.minutes ?? null)
    : null;
  if (
    alert !== null &&
    (!Number.isInteger(alert) || alert < 0 || alert > 40320)
  )
    return;
  return {
    title: data.summary,
    day: date,
    time,
    duration,
    cancelled: false,
    alert,
  };
}
// Short-lived access only. No refresh token or passphrase is stored. Each sync
// is a user action and addresses exactly one dated occurrence by its Google ID.
export function calendarRoute(
  query: Query,
  origin: string,
  client?: Client,
  send: typeof fetch = fetch,
): Routes<"calendar">["calendar"] {
  const pending = new Map<
    string,
    { state: string; verifier: string; until: number }
  >();
  const signed = new Map<string, { token: string; until: number }>();
  const running = new Set<string>();
  const redirect = origin + "/google-return";
  const random = () => randomBytes(32).toString("base64url");
  return async (owner, b) => {
    for (const map of [pending, signed])
      for (const [k, v] of map) if (v.until <= Date.now()) map.delete(k);
    if (b.action === "status")
      return [200, { enabled: !!client, connected: signed.has(owner) }];
    if (!client) return [403];
    if (running.has(owner)) return [409];
    if (b.action === "connect") {
      const state = random(),
        verifier = random();
      pending.set(owner, { state, verifier, until: Date.now() + 10 * minute });
      const params = new URLSearchParams({
        client_id: client.id,
        redirect_uri: redirect,
        response_type: "code",
        scope,
        state,
        code_challenge: createHash("sha256")
          .update(verifier)
          .digest("base64url"),
        code_challenge_method: "S256",
        prompt: "select_account",
      });
      return [
        200,
        { url: "https://accounts.google.com/o/oauth2/v2/auth?" + params },
      ];
    }
    if (b.action === "disconnect") {
      pending.delete(owner);
      signed.delete(owner);
      return [200, { enabled: true, connected: false }];
    }
    running.add(owner);
    try {
      if (b.action === "authorize") {
        const p = pending.get(owner);
        if (
          !p ||
          p.state !== b.state ||
          typeof b.code !== "string" ||
          b.code.length > 2048
        )
          return [403];
        pending.delete(owner);
        const body = new URLSearchParams({
          client_id: client.id,
          client_secret: client.secret,
          code: b.code,
          code_verifier: p.verifier,
          redirect_uri: redirect,
          grant_type: "authorization_code",
        });
        const response = await send("https://oauth2.googleapis.com/token", {
          method: "POST",
          body,
          signal: AbortSignal.timeout(9000),
          redirect: "error",
        });
        if (!response.ok) return [403];
        const result: unknown = await response.json();
        if (
          !plain(result) ||
          result.scope !== scope ||
          typeof result.access_token !== "string" ||
          typeof result.expires_in !== "number"
        )
          return [403];
        signed.set(owner, {
          token: result.access_token,
          until: Date.now() + Math.min(3600, result.expires_in) * 1000,
        });
        return [200, { enabled: true, connected: true }];
      }
      const credential = signed.get(owner);
      if (!credential) return [403];
      if (b.action === "list" && typeof b.day === "string" && day(b.day)) {
        const entries = await query<{
          id: string;
          title: string;
          time: string;
          alert: number | null;
        }>(
          `SELECT e.id,e.title,e.at_time AS time,(c.baseline->>'alert')::int AS alert FROM entries e LEFT JOIN calendar_events c ON c.owner=e.owner AND c.entry=e.id WHERE e.owner=$1 AND e.day=$2 AND e.removed IS NULL AND e.at_time<>'' AND e.timing IS NOT NULL ORDER BY e.at_time,e.id LIMIT 100`,
          [owner, b.day],
        );
        return [200, { entries }];
      }
      if (
        b.action !== "sync" ||
        typeof b.entry !== "string" ||
        !b.entry ||
        b.entry.includes("\0")
      )
        return [400];
      const alert = b.alert,
        guest = b.guest;
      if (
        alert !== null &&
        (typeof alert !== "number" ||
          !Number.isInteger(alert) ||
          alert < 0 ||
          alert > 40320)
      )
        return [400];
      if (
        guest !== undefined &&
        (typeof guest !== "string" ||
          guest.length > 200 ||
          !/^\S+@[^\s,]+\.\S+$/.test(guest))
      )
        return [400];
      const entry = b.entry;
      const [row] = await query<Slot & { rev: number; done: boolean }>(
        `SELECT e.title,e.day,e.at_time AS time,(e.timing->>'minutes')::int AS duration,e.status='Skipped' AS cancelled,e.status='Done' AS done,u.rev FROM entries e JOIN users u ON u.id=e.owner WHERE e.owner=$1 AND e.id=$2 AND e.removed IS NULL AND e.at_time<>'' AND e.timing IS NOT NULL`,
        [owner, entry],
      );
      if (!row) return [404];
      const { rev, done, ...fields } = row;
      const local: Slot = { ...fields, alert };
      const request = async (
        url: string,
        method = "GET",
        payload?: object,
        etag?: string,
      ) => {
        const response = await send(url, {
          method,
          headers: {
            authorization: "Bearer " + credential.token,
            "content-type": "application/json",
            ...(etag ? { "If-Match": etag } : {}),
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(7000),
          redirect: "error",
        });
        if (response.status === 401) signed.delete(owner);
        if (response.status === 412) return null;
        if (!response.ok) throw Error("Calendar unavailable");
        const value: unknown = await response.json();
        if (!plain(value)) throw Error("Invalid calendar reply");
        return value;
      };
      const [prior] = await query<Link>(
        "SELECT event,baseline FROM calendar_events WHERE owner=$1 AND entry=$2",
        [owner, entry],
      );
      if (!prior && local.cancelled) return [400];
      const [stored] = await query<{ calendar: string }>(
        "SELECT calendar FROM personal_calendars WHERE owner=$1",
        [owner],
      );
      let calendar = stored?.calendar;
      if (!calendar) {
        const created = await request(base, "POST", {
          summary: "Deeksha",
          timeZone: "Asia/Kolkata",
        });
        if (typeof created?.id !== "string") return [503];
        calendar = created.id;
        await query("INSERT INTO personal_calendars VALUES($1,$2)", [
          owner,
          calendar,
        ]);
      }
      const events = base + "/" + encodeURIComponent(calendar) + "/events";
      const notify = guest ? "?sendUpdates=all" : "?sendUpdates=none";
      let event = prior?.event;
      if (!prior) {
        // Stable request identity prevents duplicate events on a network retry.
        event = createHash("sha256")
          .update(calendar + "\0" + entry)
          .digest("hex");
        const result = await request(events + notify, "POST", {
          ...eventBody(local, guest),
          id: event,
        });
        if (result?.id !== event) return [409];
      } else {
        const url = events + "/" + encodeURIComponent(event);
        const data = await request(url);
        if (
          !data ||
          (data.status !== "cancelled" && typeof data.etag !== "string")
        )
          return [409];
        const remote = fromEvent(data, prior.baseline);
        if (!remote) return [409];
        if (!same(remote, prior.baseline) && !same(local, remote)) {
          if (
            !same(local, prior.baseline) ||
            guest ||
            (done && remote.cancelled)
          )
            return [409];
          // A change during the network request must not be overwritten.
          const changed = await query(
            `WITH accepted AS (UPDATE users SET rev=rev+1 WHERE id=$1 AND rev=$3 RETURNING id),
     saved AS (UPDATE entries SET title=$4,day=$5,at_time=$6,timing=jsonb_set(timing,'{minutes}',$7::jsonb),status=CASE WHEN $8::text='true' THEN 'Skipped' ELSE status END FROM accepted WHERE owner=accepted.id AND entries.id=$2 RETURNING owner)
     UPDATE calendar_events SET baseline=$9::jsonb FROM saved WHERE calendar_events.owner=saved.owner AND entry=$2 RETURNING entry`,
            [
              owner,
              entry,
              String(rev),
              remote.title,
              remote.day,
              remote.time,
              String(remote.duration),
              String(remote.cancelled),
              JSON.stringify(remote),
            ],
          );
          if (!changed.length) return [409];
          return [
            200,
            { message: "Google changes saved. Refresh your planner." },
          ];
        }
        if (!same(local, remote) || guest) {
          if (
            remote.cancelled ||
            (Array.isArray(data.attendees) && data.attendees.length)
          )
            return [409];
          const result = await request(
            url + notify,
            "PATCH",
            local.cancelled ? { status: "cancelled" } : eventBody(local, guest),
            String(data.etag),
          );
          if (!result) return [409];
        }
      }
      await query(
        "INSERT INTO calendar_events(owner,entry,event,baseline) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(owner,entry) DO UPDATE SET baseline=excluded.baseline",
        [owner, entry, event, JSON.stringify(local)],
      );
      return [200, { message: "Synced with your Deeksha calendar." }];
    } catch {
      return [503];
    } finally {
      running.delete(owner);
    }
  };
}
