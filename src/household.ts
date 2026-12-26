// A household of two accounts. Every statement finds the household through the
// signed-in account, so nothing here reads or writes anyone's own records.
import { createHash, randomBytes } from "node:crypto";
import { Attempts } from "./attempts.ts";
import type { HomeAnswer, Revision } from "./contracts/api.ts";
import { validShared, validTick, type Home } from "./contracts/household.ts";
import type { Query } from "./database.ts";
import type { Answer, Routes } from "./http.ts";

export const homeSchema = [
  // rev guards the plan. ticks counts shopping separately, so that ticking the
  // list never conflicts with planning.
  "CREATE TABLE IF NOT EXISTS households(id serial PRIMARY KEY, rev int NOT NULL DEFAULT 0, ticks int NOT NULL DEFAULT 0, code text UNIQUE, expires timestamptz)",
  // One household for each account, and two seats in each.
  "CREATE TABLE IF NOT EXISTS members(owner int PRIMARY KEY REFERENCES users(id), household int NOT NULL REFERENCES households(id), seat int NOT NULL CHECK (seat IN (1,2)), UNIQUE(household,seat))",
  "CREATE TABLE IF NOT EXISTS shared_records(household int REFERENCES households(id), kind text, id text, archived boolean NOT NULL, body jsonb NOT NULL, author int REFERENCES users(id), seq bigserial, PRIMARY KEY(household,kind,id))",
  // The latest tap each open page made on a line, to tell when one arrives late.
  "CREATE TABLE IF NOT EXISTS tick_order(household int REFERENCES households(id), id text, client text, n int NOT NULL, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(household,id,client))",
];
const counters =
  "SELECT h.id,h.rev,h.ticks FROM members m JOIN households h ON h.id=m.household WHERE m.owner=$1::int";
export const readHome = `SELECT h.id,h.rev,h.ticks,m.owner AS me,(h.code IS NOT NULL AND h.expires>now()) AS inviting,
(SELECT jsonb_agg(jsonb_build_object('id',u.id,'name',u.name) ORDER BY x.seat) FROM members x JOIN users u ON u.id=x.owner WHERE x.household=h.id) AS members,
COALESCE((SELECT jsonb_agg(jsonb_build_object('kind',kind,'id',s.id,'archived',archived,'body',body,'author',author) ORDER BY seq) FROM shared_records s WHERE s.household=h.id),'[]'::jsonb) AS shared
FROM members m JOIN households h ON h.id=m.household WHERE m.owner=$1::int`;
const start = `WITH h AS (INSERT INTO households DEFAULT VALUES RETURNING id)
INSERT INTO members SELECT $1::int,id,1 FROM h RETURNING household`;
// Only while a seat is free. A new code replaces the one before it.
const invite = `UPDATE households h SET code=$2,expires=now()+interval '1 day',rev=rev+1 FROM members m
WHERE m.owner=$1::int AND h.id=m.household AND (SELECT count(*) FROM members x WHERE x.household=h.id)=1 RETURNING h.id`;
// A code works once. Someone alone in a household brings its meals along.
const join = `WITH home AS (
 UPDATE households h SET code=NULL,rev=rev+1 WHERE code=$2 AND expires>now()
 AND (SELECT count(*) FROM members x WHERE x.household=h.id)=1
 AND NOT EXISTS(SELECT 1 FROM members x WHERE x.household=h.id AND x.owner=$1::int)
 AND NOT EXISTS(SELECT 1 FROM members mine JOIN members other ON other.household=mine.household AND other.owner<>mine.owner WHERE mine.owner=$1::int)
 RETURNING id
), moved AS (
 UPDATE shared_records s SET household=home.id FROM home,members m
 WHERE m.owner=$1::int AND s.household=m.household AND s.kind IN ('dish','template')
)
INSERT INTO members SELECT $1::int,home.id,CASE WHEN EXISTS(SELECT 1 FROM members x WHERE x.household=home.id AND x.seat=1) THEN 2 ELSE 1 END FROM home
ON CONFLICT(owner) DO UPDATE SET household=excluded.household,seat=excluded.seat RETURNING household`;
// The last one stays, so that a plan is never left without an owner.
const leave = `WITH gone AS (
 DELETE FROM members m WHERE owner=$1::int AND EXISTS(SELECT 1 FROM members x WHERE x.household=m.household AND x.owner<>m.owner) RETURNING household
) UPDATE households h SET rev=rev+1,code=NULL FROM gone WHERE h.id=gone.household RETURNING h.id`;
// $3 is the household the change was made in, in case it is another one by now.
const writeShared = `WITH changed AS (
 UPDATE households h SET rev=rev+1 FROM members m WHERE m.owner=$2::int AND h.id=m.household AND h.id=$3::int AND h.rev=$4::int RETURNING h.id,h.rev
), r AS (
 INSERT INTO shared_records(household,kind,id,archived,body,author)
 SELECT c.id,x.kind,x.id,x.archived,x.body,$2::int
 FROM changed c CROSS JOIN LATERAL jsonb_to_recordset($1::jsonb) AS x(kind text,id text,archived boolean,body jsonb)
 ON CONFLICT(household,kind,id) DO UPDATE SET archived=excluded.archived,body=excluded.body,author=excluded.author
) SELECT rev FROM changed`;
// Not gated, so two people can tick at once. The last tap on a line counts, and
// one that arrives after a later one from the same page changes nothing.
const writeTick = `WITH mine AS (
 SELECT household FROM members WHERE owner=$2::int AND household=$3::int
), old AS (
 DELETE FROM tick_order t USING mine WHERE t.household=mine.household AND t.id<>$4 AND t.at<now()-interval '1 day'
), newest AS (
 INSERT INTO tick_order AS t SELECT household,$4,$5,$6::int FROM mine
 ON CONFLICT(household,id,client) DO UPDATE SET n=excluded.n,at=excluded.at WHERE t.n<excluded.n RETURNING t.household
), changed AS (
 UPDATE households h SET ticks=ticks+1 FROM newest WHERE h.id=newest.household RETURNING h.id,h.ticks
), r AS (
 INSERT INTO shared_records(household,kind,id,archived,body,author) SELECT id,'tick',$4,false,$1::jsonb,$2::int FROM changed
 ON CONFLICT(household,kind,id) DO UPDATE SET body=excluded.body,author=excluded.author
) SELECT (SELECT ticks FROM changed) AS ticks FROM mine`;

const hash = (x: string) => createHash("sha256").update(x).digest("hex");
const number = (v: unknown): v is number => Number.isSafeInteger(v);

export function householdRoutes(
  query: Query,
): Routes<"home" | "share" | "tick"> {
  const codeTries = new Attempts();
  const homeOf = async (owner: string) =>
    (await query<Home>(readHome, [owner]))[0] ?? null;
  const change = {
    start: async (owner: string): Promise<Answer<HomeAnswer>> => {
      await query(start, [owner]);
      return [200, { home: await homeOf(owner) }];
    },
    invite: async (owner: string): Promise<Answer<HomeAnswer>> => {
      const code = randomBytes(6).toString("hex");
      return (await query(invite, [owner, hash(code)])).length
        ? [200, { code, home: await homeOf(owner) }]
        : [409];
    },
    join: async (
      owner: string,
      given: unknown,
    ): Promise<Answer<HomeAnswer>> => {
      if (!codeTries.allow(owner)) return [429];
      const code = String(given).trim().toLowerCase();
      return (await query(join, [owner, hash(code)])).length
        ? [200, { home: await homeOf(owner) }]
        : [404];
    },
    leave: async (owner: string): Promise<Answer<HomeAnswer>> =>
      (await query(leave, [owner])).length ? [200, { home: null }] : [409],
  };
  return {
    home: async (owner, b) => {
      if (b.action !== undefined)
        return typeof b.action === "string" && Object.hasOwn(change, b.action)
          ? change[b.action as keyof typeof change](owner, b.code)
          : [400];
      // Asked often while a shared screen is open, so an unchanged one is cheap.
      const [now] = await query<Pick<Home, "id" | "rev" | "ticks">>(counters, [
        owner,
      ]);
      return now &&
        now.id === b.id &&
        now.rev === b.rev &&
        now.ticks === b.ticks
        ? [200, { same: true }]
        : [200, { home: now ? await homeOf(owner) : null }];
    },
    share: async (owner, b) => {
      if (!number(b.home) || !number(b.rev) || !validShared(b.changes))
        return [400];
      const [saved] = await query<Revision>(writeShared, [
        JSON.stringify(b.changes),
        owner,
        String(b.home),
        String(b.rev),
      ]);
      return saved ? [200, saved] : [409];
    },
    tick: async (owner, b) => {
      if (!validTick(b)) return [400];
      const [saved] = await query<{ ticks: number }>(writeTick, [
        JSON.stringify(b.body),
        owner,
        String(b.home),
        b.id,
        b.client,
        String(b.n),
      ]);
      return saved ? [200, saved] : [409];
    },
  };
}
