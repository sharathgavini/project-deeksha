// Accounts and sessions. A password is kept only as a salted scrypt digest and a
// session only as a hash, so the database holds nothing that signs anyone in.
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { promisify } from "node:util";
import { Attempts } from "./attempts.ts";
import type { Query } from "./database.ts";
import type { Answer, Input } from "./http.ts";

export const accountSchema = [
  "CREATE TABLE IF NOT EXISTS users(id serial primary key, name text unique, salt text, digest text, rev int default 0, data jsonb)",
  "CREATE TABLE IF NOT EXISTS sessions(token text primary key, owner int references users(id), expires timestamptz)",
];

const token = () => randomBytes(32).toString("hex");
const hash = (x: string) => createHash("sha256").update(x).digest("hex");
const derive = async (password: string, salt: string) =>
  ((await promisify(scrypt)(password, salt, 64)) as Buffer).toString("hex");
const same = (a: string, b: string) =>
  timingSafeEqual(Buffer.from(a), Buffer.from(b));

// The stored form of the session that a request carries.
export const sessionOf = (req: IncomingMessage) =>
  hash(req.headers.cookie?.match(/(?:^|; )deeksha=([a-f0-9]{64})/)?.[1] || "");
// Whose session this is. Every signed-in request gets its owner here or in a
// statement with the same two conditions.
export async function signedIn(query: Query, session: string) {
  const [found] = await query<{ owner: number }>(
    "SELECT owner FROM sessions WHERE token=$1 AND expires>now()",
    [session],
  );
  return found && String(found.owner);
}

// Signing in and out give the new value of the cookie, blank to remove it.
export type SignIn = { answer: Answer; cookie?: string };
export function accountRoutes(query: Query, invitation: string) {
  const tries = new Attempts();
  const signIn = async (b: Input, joining: boolean): Promise<SignIn> => {
    const name = String(b.name).trim().toLowerCase();
    const { password } = b;
    if (
      !/^[a-z0-9._-]{2,50}$/.test(name) ||
      typeof password !== "string" ||
      password.length < 12 ||
      password.length > 150
    )
      return { answer: [400] };
    if (!tries.allow(name)) return { answer: [429] };
    if (joining) {
      if (!same(hash(String(b.invite)), hash(invitation)))
        return { answer: [403] };
      const salt = token();
      const added = await query(
        "INSERT INTO users(name,salt,digest) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id",
        [name, salt, await derive(password, salt)],
      );
      if (!added.length) return { answer: [409] };
    }
    const [user] = await query<{ id: number; salt: string; digest: string }>(
      "SELECT id,salt,digest FROM users WHERE name=$1",
      [name],
    );
    // An unknown name takes as long as a wrong password.
    const digest = await derive(password, user?.salt || token());
    if (!user || !same(user.digest, digest)) return { answer: [401] };
    const cookie = token();
    await query(
      "WITH cleanup AS (DELETE FROM sessions WHERE expires<=now()) INSERT INTO sessions VALUES($1,$2,now()+interval '7 days')",
      [hash(cookie), String(user.id)],
    );
    return { answer: [200, {}], cookie };
  };
  return {
    login: (b: Input) => signIn(b, false),
    join: (b: Input) => signIn(b, true),
    logout: async (_: Input, session: string): Promise<SignIn> => {
      await query("DELETE FROM sessions WHERE token=$1", [session]);
      return { answer: [200, {}], cookie: "" };
    },
  };
}
