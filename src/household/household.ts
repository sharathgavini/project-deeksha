// A household of two accounts. Every statement finds the household through the
// signed-in account, so nothing here reads or writes anyone's own records.
import { createHash, randomBytes } from "node:crypto";
import { Attempts } from "../auth/attempts.ts";
import type { HomeAnswer } from "../contracts/api.ts";
import { validShared, validTick, type Home } from "../contracts/household.ts";
import { day, plain } from "../contracts/checks.ts";
import type { Query } from "../db/database.ts";
import { daysBetween, monday, shift, today as todayInIndia } from "../dates.ts";
import type { Answer, Routes } from "../http.ts";
import { only } from "../db/rows.ts";

export const homeSchema = [
  // rev guards the plan. ticks counts shopping separately, so that ticking the
  // list never conflicts with planning.
  "CREATE TABLE IF NOT EXISTS households(id serial PRIMARY KEY, rev int NOT NULL DEFAULT 0, ticks int NOT NULL DEFAULT 0, code text UNIQUE, expires timestamptz)",
  // One household for each account, and two seats in each.
  "CREATE TABLE IF NOT EXISTS members(owner int PRIMARY KEY REFERENCES users(id), household int NOT NULL REFERENCES households(id), seat int NOT NULL CHECK (seat IN (1,2)), UNIQUE(household,seat))",
  "CREATE TABLE IF NOT EXISTS shared_records(household int REFERENCES households(id), kind text, id text, archived boolean NOT NULL, body jsonb NOT NULL, author int REFERENCES users(id), seq bigserial, PRIMARY KEY(household,kind,id))",
  // Meals by day and ticks by week.
  `CREATE INDEX IF NOT EXISTS shared_day ON shared_records(household,kind,(COALESCE(body->>'day',body->>'week')))`,
  // The latest tap each open page made on a line, to tell when one arrives late.
  "CREATE TABLE IF NOT EXISTS tick_order(household int REFERENCES households(id), id text, client text, n int NOT NULL, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(household,id,client))",
];
const counters =
  "SELECT h.id,h.rev,h.ticks FROM members m JOIN households h ON h.id=m.household WHERE m.owner=$1::int";
const sharedText =
  "json_build_object('kind',s.kind,'id',s.id,'archived',s.archived,'body',s.body,'author',s.author)";
// The meals and ticks of a time, by an expression that has an index.
const dated = (range: string) =>
  `s.kind IN ('dish','tick','event') AND COALESCE(s.body->>'day',s.body->>'week')${range}`;
// Everything in use, and meals and ticks from the Monday $2 on. Without
// 'rows' in $3 none of them come, since an export reads them bit by bit.
export const readHome = `SELECT h.id,h.rev,h.ticks,m.owner AS me,(h.code IS NOT NULL AND h.expires>now()) AS inviting,
(SELECT jsonb_agg(jsonb_build_object('id',u.id,'name',u.name) ORDER BY x.seat) FROM members x JOIN users u ON u.id=x.owner WHERE x.household=h.id) AS members,
$2::text AS "from",
COALESCE((SELECT json_agg(${sharedText} ORDER BY seq) FROM (
 SELECT * FROM shared_records s WHERE s.household=h.id AND s.kind IN ('template','slot','repeat','vegDays','buy','list')
 UNION ALL SELECT * FROM shared_records s WHERE s.household=h.id AND ${dated(">=$2")}
) s WHERE $3='rows'),'[]') AS shared
FROM members m JOIN households h ON h.id=m.household WHERE m.owner=$1::int`;
const readWeeks = `SELECT h.id,h.rev,h.ticks,
COALESCE((SELECT json_agg(${sharedText} ORDER BY seq) FROM shared_records s WHERE s.household=h.id AND ${dated(" BETWEEN $2 AND $3")}),'[]') AS shared
FROM members m JOIN households h ON h.id=m.household WHERE m.owner=$1::int`;
// One dish for each title. The form counts capital letters as the same.
const readDishes = `SELECT COALESCE(json_agg(${sharedText} ORDER BY seq),'[]') AS dishes FROM (
 SELECT DISTINCT ON (lower(s.body->>'title')) s.* FROM members m JOIN shared_records s ON s.household=m.household
 WHERE m.owner=$1::int AND s.kind='dish' ORDER BY lower(s.body->>'title'),s.seq DESC
) s`;
export const exportedShared = {
  text: sharedText,
  kind: "s.kind",
  id: "s.id",
  from: "members m JOIN shared_records s ON s.household=m.household WHERE m.owner=$1::int",
  order: "s.seq",
};
const start = `WITH h AS (INSERT INTO households DEFAULT VALUES RETURNING id)
INSERT INTO members SELECT $1::int,id,1 FROM h RETURNING household`;
// Only while a seat is free. A new code replaces the one before it.
const invite = `UPDATE households h SET code=$2,expires=now()+interval '1 day',rev=rev+1 FROM members m
WHERE m.owner=$1::int AND h.id=m.household AND (SELECT count(*) FROM members x WHERE x.household=h.id)=1 RETURNING h.id`;
// A code works once. Someone alone in a household brings its meals along. A meal
// that is saved there at the same moment changes its revision, and then nothing
// happens here, so that the next try takes the meal too.
// Lock in the same order even if both people accept each other's codes.
// Check both revisions after waiting. Neither household changes on refusal.
const join = `WITH candidate AS (
 SELECT dest.id AS target,dest.rev AS target_rev,src.id AS origin,src.rev AS origin_rev
 FROM households dest LEFT JOIN members m ON m.owner=$1::int
 LEFT JOIN households src ON src.id=m.household
 WHERE dest.code=$2 AND dest.expires>now() AND dest.id IS DISTINCT FROM src.id
 AND (SELECT count(*) FROM members x WHERE x.household=dest.id)=1
 AND NOT EXISTS(SELECT 1 FROM members x WHERE x.household=src.id AND x.owner<>$1::int)
), locked AS (
 SELECT h.id,h.rev FROM households h JOIN candidate c ON h.id IN (c.origin,c.target)
 ORDER BY h.id FOR UPDATE OF h
), eligible AS (
 SELECT c.* FROM candidate c JOIN locked d ON d.id=c.target AND d.rev=c.target_rev
 WHERE c.origin IS NULL OR EXISTS(SELECT 1 FROM locked s WHERE s.id=c.origin AND s.rev=c.origin_rev)
), changed AS (
 UPDATE households h SET code=NULL,rev=h.rev+1 FROM eligible e
 WHERE h.id IN (e.origin,e.target) RETURNING h.id,e.target
), home AS (
 SELECT id FROM changed WHERE id=target
), moved AS (
 UPDATE shared_records s SET household=home.id FROM home,members m
 WHERE m.owner=$1::int AND s.household=m.household AND s.kind<>'tick'
 AND NOT EXISTS(SELECT 1 FROM shared_records x WHERE x.household=home.id AND x.kind=s.kind AND x.id=s.id)
)
INSERT INTO members SELECT $1::int,home.id,CASE WHEN EXISTS(SELECT 1 FROM members x WHERE x.household=home.id AND x.seat=1) THEN 2 ELSE 1 END FROM home
ON CONFLICT(owner) DO UPDATE SET household=excluded.household,seat=excluded.seat RETURNING household`;
// The last one stays, so that a plan is never left without an owner. When both
// leave at once, the one who comes second finds another revision.
const leave = `WITH now AS (
 SELECT h.id,h.rev FROM members m JOIN households h ON h.id=m.household
 WHERE m.owner=$1::int AND EXISTS(SELECT 1 FROM members x WHERE x.household=m.household AND x.owner<>m.owner)
), freed AS (
 UPDATE households h SET rev=h.rev+1,code=NULL FROM now WHERE h.id=now.id AND h.rev=now.rev RETURNING h.id
) DELETE FROM members m USING freed WHERE m.owner=$1::int AND m.household=freed.id RETURNING household`;
// A planned day that is over stays as it was. $5 is today. Nothing that is
// saved changes there, and nothing that is ahead moves there.
//
// The past days of a repeat follow from its row. Once it has begun, only its end
// can change, and to no earlier than yesterday. One that is over stays over, and
// a new one begins today or later. A dish that stands for one day of a repeat
// belongs to that day. Vegetarian days are changed only by the person they are
// of, from today on.
const findLocked = `SELECT 1 FROM members m
CROSS JOIN jsonb_to_recordset($1::jsonb) AS x(kind text,id text,archived boolean,body jsonb)
LEFT JOIN shared_records s ON s.household=m.household AND s.kind=x.kind AND s.id=x.id
WHERE m.owner=$2::int AND m.household=$3::int AND CASE x.kind
WHEN 'dish' THEN (s.id IS NOT NULL AND (s.body->>'day'<$5 OR x.body->>'day'<$5))
 OR EXISTS(SELECT 1 FROM shared_records r WHERE r.household=m.household AND r.kind='repeat'
  AND x.id LIKE r.id||'-____-__-__' AND (right(x.id,10)<>x.body->>'day' OR x.body->>'day'<$5))
WHEN 'repeat' THEN CASE WHEN s.id IS NULL OR s.body->>'from'>=$5 THEN x.body->>'from'<$5
 ELSE s.archived OR x.archived OR s.body-'until'<>x.body-'until'
 OR (s.body->>'until'<>'' AND s.body->>'until'<$6)
 OR (x.body->>'until'<>'' AND x.body->>'until'<$6) END
WHEN 'vegDays' THEN x.id<>$2::int::text
 OR jsonb_path_query_array(x.body,'$.sets[*] ? (@.from < $day)',jsonb_build_object('day',$5::text))
 <>COALESCE(jsonb_path_query_array(s.body,'$.sets[*] ? (@.from < $day)',jsonb_build_object('day',$5::text)),'[]')
ELSE false END LIMIT 1`;
// Compare portion keys as text so aliases like 01 cannot stand for member 1.
// A template holds several dishes. The other meal rows hold one each.
const outsiders = `SELECT 1 FROM jsonb_array_elements($1::jsonb) AS change
 CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN change->>'kind'='template'
   THEN change->'body'->'dishes' ELSE jsonb_build_array(change->'body') END) AS dish
 CROSS JOIN LATERAL jsonb_object_keys(dish->'portions') AS portion(person)
 WHERE NOT EXISTS(SELECT 1 FROM members m WHERE m.household=$3::int AND m.owner::text=portion.person)`;

// Use a single snapshot to check the household, its members and past meals.
// Joining, leaving or editing also changes rev, invalidating a waiting writer.
const writeShared = `WITH current_home AS (
 SELECT h.id FROM members m JOIN households h ON h.id=m.household
 WHERE m.owner=$2::int AND h.id=$3::int AND h.rev=$4::int
), denied AS (
 SELECT id FROM current_home WHERE EXISTS(${findLocked}) OR EXISTS(${outsiders})
), changed AS (
 UPDATE households h SET rev=rev+1 FROM current_home c
 WHERE h.id=c.id AND h.rev=$4::int AND NOT EXISTS(SELECT 1 FROM denied) RETURNING h.id,h.rev
), r AS (
 INSERT INTO shared_records(household,kind,id,archived,body,author)
 SELECT c.id,x.kind,x.id,x.archived,x.body,$2::int
 FROM changed c CROSS JOIN LATERAL jsonb_to_recordset($1::jsonb) AS x(kind text,id text,archived boolean,body jsonb)
 ON CONFLICT(household,kind,id) DO UPDATE SET archived=excluded.archived,body=excluded.body,author=excluded.author
) SELECT (SELECT rev FROM changed) AS rev, EXISTS(SELECT 1 FROM denied) AS denied`;
// Not gated, so two people can tick at once. The last tap on a line counts, and
// one that arrives after a later one from the same page changes nothing. The old
// taps that it clears away may be in use by the other person, who would wait for
// this one in turn, so those are left for another time.
const writeTick = `WITH mine AS (
 SELECT household FROM members WHERE owner=$2::int AND household=$3::int
), old AS (
 DELETE FROM tick_order WHERE (household,id,client) IN (
  SELECT t.household,t.id,t.client FROM tick_order t JOIN mine ON t.household=mine.household
  WHERE t.id<>$4 AND t.at<now()-interval '1 day' FOR UPDATE OF t SKIP LOCKED
 )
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

// This week, the two before it, and everything planned ahead.
const firstWeek = () => shift(monday(todayInIndia()), -14);
export const homeOf = async (query: Query, owner: string, from = firstWeek()) =>
  (await query<Home>(readHome, [owner, from, "rows"]))[0] ?? null;
const maxWeeks = 8;

export function householdRoutes(
  query: Query,
  today = todayInIndia,
): Routes<"home" | "share" | "tick"> {
  const codeTries = new Attempts();
  // Joining and leaving do nothing when someone saves at the same moment. What
  // they then find decides, so a refusal is real.
  const settle = async (sql: string, values: string[]) => {
    for (let tries = 0; tries < 3; tries++)
      if ((await query(sql, values)).length) return true;
    return false;
  };
  const change = {
    start: async (
      owner: string,
      from?: string,
    ): Promise<Answer<HomeAnswer>> => {
      await query(start, [owner]);
      return [200, { home: await homeOf(query, owner, from) }];
    },
    invite: async (
      owner: string,
      from?: string,
    ): Promise<Answer<HomeAnswer>> => {
      const code = randomBytes(6).toString("hex");
      return (await query(invite, [owner, hash(code)])).length
        ? [200, { code, home: await homeOf(query, owner, from) }]
        : [409];
    },
    join: async (
      owner: string,
      from: string | undefined,
      given: unknown,
    ): Promise<Answer<HomeAnswer>> => {
      if (!codeTries.allow(owner)) return [429];
      const code = String(given).trim().toLowerCase();
      return (await settle(join, [owner, hash(code)]))
        ? [200, { home: await homeOf(query, owner, from) }]
        : [404];
    },
    leave: async (owner: string): Promise<Answer<HomeAnswer>> =>
      (await settle(leave, [owner])) ? [200, { home: null }] : [409],
  };
  // Weeks from before the ones that came with the account.
  const earlier = async (
    owner: string,
    weeks: unknown,
  ): Promise<Answer<HomeAnswer>> => {
    if (!plain(weeks) || !only(weeks, "from", "to")) return [400];
    const { from, to } = weeks as { from: string; to: string };
    if (!day(from) || !day(to) || from > to) return [400];
    if (daysBetween(from, to) >= maxWeeks * 7) return [400];
    const [found] = await query<NonNullable<HomeAnswer["earlier"]>>(readWeeks, [
      owner,
      from,
      to,
    ]);
    return [200, found ? { earlier: found } : { home: null }];
  };
  return {
    home: async (owner, b) => {
      if (b.weeks !== undefined)
        return only(b, "weeks") ? earlier(owner, b.weeks) : [400];
      if (b.dishes !== undefined) {
        if (!only(b, "dishes") || b.dishes !== true) return [400];
        const [found] = await query<Pick<HomeAnswer, "dishes">>(readDishes, [
          owner,
        ]);
        return [200, found];
      }
      if (b.from !== undefined && !day(b.from)) return [400];
      const from = b.from as string | undefined;
      if (b.action !== undefined)
        return typeof b.action === "string" && Object.hasOwn(change, b.action)
          ? change[b.action as keyof typeof change](owner, from, b.code)
          : [400];
      // A page from before this would take the last weeks for all of them.
      if (!from) return [400];
      // Asked often while a shared screen is open, so an unchanged one is cheap.
      const [now] = await query<Pick<Home, "id" | "rev" | "ticks">>(counters, [
        owner,
      ]);
      return now &&
        now.id === b.id &&
        now.rev === b.rev &&
        now.ticks === b.ticks
        ? [200, { same: true }]
        : [200, { home: now ? await homeOf(query, owner, from) : null }];
    },
    share: async (owner, b) => {
      if (!number(b.home) || !number(b.rev) || !validShared(b.changes))
        return [400];
      const date = today();
      const [saved] = await query<{ rev: number | null; denied: boolean }>(
        writeShared,
        [
          JSON.stringify(b.changes),
          owner,
          String(b.home),
          String(b.rev),
          date,
          shift(date, -1),
        ],
      );
      if (saved.denied) return [403];
      return saved.rev === null ? [409] : [200, { rev: saved.rev }];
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
