import { derive, hash, same, token } from "./accounts.ts";
import { Attempts } from "./attempts.ts";
import type { OwnDatabase, Query } from "../db/database.ts";
import type { Input, Refusal } from "../http.ts";

type Store = Query & Partial<Pick<OwnDatabase, "transaction">>;

async function activeSessions(query: Query, owner: string) {
  return query<{ token: string; expires: string }>(
    "SELECT token,expires FROM sessions WHERE owner=$1 AND expires>now() ORDER BY expires DESC",
    [owner],
  );
}

// Public session IDs are separate from both the cookie and its database digest.
export async function sessionList(
  query: Query,
  owner: string,
  session: string,
) {
  const rows = await activeSessions(query, owner);
  return rows.map((r) => ({
    id: hash(r.token),
    expires: r.expires,
    current: r.token === session,
  }));
}

const privateTables = [
  "sessions",
  "access_keys",
  "calendar_events",
  "personal_calendars",
  "garmin_activities",
  "garmin_days",
  "daily_notes",
  "records",
  "entries",
  "routine_templates",
  "day_modes",
  "media",
  "photos",
];

async function erase(query: Query, owner: string) {
  // Serialize membership changes with invitations and writes to shared meals.
  const [home] = await query<{ id: number }>(
    "SELECT h.id FROM households h JOIN members m ON m.household=h.id WHERE m.owner=$1 FOR UPDATE OF h,m",
    [owner],
  );
  if (home) {
    const id = String(home.id);
    await query("DELETE FROM members WHERE owner=$1", [owner]);
    const other = await query("SELECT owner FROM members WHERE household=$1", [
      id,
    ]);
    if (other.length) {
      await query(
        "UPDATE households SET rev=rev+1,code=NULL,expires=NULL WHERE id=$1",
        [id],
      );
    } else {
      await query("DELETE FROM tick_order WHERE household=$1", [id]);
      await query("DELETE FROM shared_records WHERE household=$1", [id]);
      await query("DELETE FROM households WHERE id=$1", [id]);
    }
  }
  // Includes households the account already left. The partner keeps shared history.
  await query("UPDATE shared_records SET author=NULL WHERE author=$1", [owner]);
  for (const table of privateTables)
    await query("DELETE FROM " + table + " WHERE owner=$1", [owner]);
  await query("DELETE FROM users WHERE id=$1", [owner]);
}

const validPassword = (p: unknown): p is string =>
  typeof p === "string" && p.length >= 12 && p.length <= 150;

export function accountSettings(query: Store) {
  const tries = new Attempts();
  return async (
    owner: string,
    input: Input,
    session: string,
  ): Promise<Refusal | undefined> => {
    const { action, password, next, confirm, id } = input;
    if (action === "endSession") {
      const target = (await activeSessions(query, owner)).find(
        (row) => hash(row.token) === id,
      );
      if (!target || target.token === session) return 404;
      await query("DELETE FROM sessions WHERE token=$1 AND owner=$2", [
        target.token,
        owner,
      ]);
      return;
    }
    if (
      !validPassword(password) ||
      (action === "changePassword"
        ? !validPassword(next) || password === next
        : action !== "removeAccount" || confirm !== "DELETE")
    )
      return 400;
    if (!tries.allow(owner)) return 429;
    const [account] = await query<{ salt: string; digest: string }>(
      "SELECT salt,digest FROM users WHERE id=$1",
      [owner],
    );
    if (!account || !same(await derive(password, account.salt), account.digest))
      return 403;
    const salt = token();
    const digest =
      action === "changePassword" && typeof next === "string"
        ? await derive(next, salt)
        : undefined;
    if (!query.transaction) return 503;
    return query.transaction(async (tx) => {
      // A password change or session revocation during scrypt cancels the request.
      const held = await tx(
        "SELECT id FROM users WHERE id=$1 AND digest=$2 FOR UPDATE",
        [owner, account.digest],
      );
      if (
        !held.length ||
        !(
          await tx(
            "SELECT token FROM sessions WHERE token=$1 AND owner=$2 AND expires>now() FOR UPDATE",
            [session, owner],
          )
        ).length
      )
        return 401;
      if (action === "removeAccount") await erase(tx, owner);
      else if (digest) {
        await tx("UPDATE users SET salt=$1,digest=$2 WHERE id=$3", [
          salt,
          digest,
          owner,
        ]);
        await tx("DELETE FROM sessions WHERE owner=$1 AND token<>$2", [
          owner,
          session,
        ]);
      }
      return;
    });
  };
}
