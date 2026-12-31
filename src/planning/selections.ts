// Which rows belong together. A page of the app shows some days, and a row
// inside them can need one outside: a block whose log is late, a meal that was
// eaten the day after. Everything here only names rows. `rows.ts` opens them.
import {
  careerKinds,
  lifeKinds,
  createKinds,
  lanes,
  type Lane,
  maxRows,
  type Listed,
  type Ref,
} from "../contracts/history.ts";
import { mealOf, slots } from "../contracts/meals.ts";
import { parents, type Kind } from "../contracts/records.ts";
import { openEntries, openEntry } from "./planner.ts";
import { openInterview } from "./records.ts";
import {
  entryRow,
  modeRow,
  placeOf,
  recordRow,
  type Selection,
} from "../db/rows.ts";

const lastDay = "9999-12-31";
const quoted = (kinds: readonly string[]) =>
  kinds.map((kind) => `'${kind}'`).join(",");
// Kinds that are in use rather than of a day.
const lasting = (Object.keys(parents) as Kind[]).filter(
  (kind) =>
    !Object.values(lanes).some((l: readonly Kind[]) => l.includes(kind)) &&
    !lifeKinds.some((k) => k === kind) &&
    !createKinds.some((k) => k === kind) &&
    !careerKinds.some((k) => k === kind),
);
// Named by a block, or logged for one.
const ofBlock = quoted([...lanes.agenda, "ride", "symptom"]);
const onDays = "body->>'day' BETWEEN $2 AND $3";
const dated = (kinds: readonly Kind[]) =>
  `SELECT ${recordRow("r")} FROM records r WHERE owner=$1::int AND kind IN (${quoted(kinds)}) AND ${onDays}`;
// An array rather than a join, so that PostgreSQL looks each row up. It cannot
// know how few rows a part has, and would otherwise read the whole table.
const among = (column: string, part: string, value = "id") =>
  `${column}=ANY(ARRAY(SELECT ${value} FROM ${part}))`;
const named = (kind: Kind, ids: string, columns = recordRow("r")) =>
  `SELECT ${columns} FROM records r WHERE owner=$1::int AND kind='${kind}' AND ${among("id", ids)}`;
const childrenOf = (kind: Kind, ids: string, columns = recordRow("r")) =>
  `SELECT ${columns} FROM records r WHERE owner=$1::int AND kind='${kind}' AND ${among("parent", ids)}`;
const part = (name: string, selects: string[]) =>
  `${name} AS MATERIALIZED (\n ${selects.join("\n UNION ")}\n)`;
const linkedTo = (blocks: string, columns: string) =>
  `SELECT ${columns} FROM records r WHERE owner=$1::int AND body->>'entry'<>'' AND ${among("body->>'entry'", blocks)} AND kind IN (${ofBlock})`;

// The rows of these lanes from one day to another. With `keep` they are what an
// account starts with: `to` is open, everything in use comes along, and so do
// the kept rows with what they need.
export function daysOf(
  owner: string,
  chosen: readonly Lane[],
  from: string,
  to = lastDay,
  keep?: Ref[],
): Selection {
  const has = (lane: Lane) => chosen.includes(lane);
  const core = (...selects: string[]) => (keep ? selects : []);
  const kept = (kind: Kind, column = "id") =>
    `SELECT ${column} FROM kept WHERE kind='${kind}' AND ${column} IS NOT NULL`;
  const parts: string[] = [];
  const wanted: string[] = [];
  if (keep) {
    parts.push(
      `asked AS MATERIALIZED (SELECT * FROM jsonb_to_recordset($4::jsonb) AS x(kind text,id text))`,
      part("kept", [
        "SELECT r.kind,r.id,r.parent,NULLIF(r.body->>'entry','') AS entry,r.seq,pg_column_size(r.body) AS size FROM asked x CROSS JOIN LATERAL (SELECT * FROM records WHERE owner=$1::int AND kind=x.kind AND id=x.id LIMIT 1) r",
      ]),
    );
    wanted.push(
      `SELECT ${recordRow("r")} FROM records r WHERE owner=$1::int AND kind IN (${quoted(lasting)})`,
      `SELECT ${placeOf("r")},kind,id,size FROM kept r`,
    );
  }
  if (has("agenda")) {
    parts.push(
      // A dated work session opens its whole idea, including sibling posts.
      part("ideas", [
        `SELECT parent AS id FROM records WHERE owner=$1::int AND kind IN ('session','post') AND NOT archived AND ${onDays}`,
        ...core(
          kept("content"),
          kept("session", "parent"),
          kept("post", "parent"),
        ),
      ]),
      part("planned", [
        `SELECT parent AS id FROM records WHERE owner=$1::int AND kind='progress' AND ${onDays}`,
        ...core(kept("progress", "parent")),
      ]),
      // Found once. What these blocks bring along brings no further blocks.
      part("blocks", [
        "SELECT id FROM entries WHERE owner=$1::int AND day BETWEEN $2 AND $3",
        named("plan", "planned", "body->>'entry'"),
        ...core(
          ...openEntries.map(
            (open) => `SELECT id FROM entries WHERE owner=$1::int AND ${open}`,
          ),
          "SELECT id FROM asked WHERE kind='entry'",
          "SELECT entry FROM kept WHERE entry IS NOT NULL",
        ),
      ]),
      part("linked", [
        linkedTo("blocks", "kind,id,parent,seq,pg_column_size(body) AS size"),
      ]),
      part("plans", ["SELECT id FROM linked WHERE kind='plan'"]),
    );
    wanted.push(
      `SELECT ${modeRow} FROM day_modes WHERE owner=$1::int AND day BETWEEN $2 AND $3`,
      `SELECT ${entryRow("e")} FROM entries e WHERE owner=$1::int AND ${among("id", "blocks")}`,
      `SELECT ${placeOf("r")},kind,id,size FROM linked r`,
      childrenOf("progress", "plans"),
      named("content", "ideas"),
      childrenOf("post", "ideas"),
      childrenOf("session", "ideas"),
    );
  }
  if (has("food")) {
    parts.push(
      part("meals", [
        `SELECT id FROM records WHERE owner=$1::int AND kind='meal' AND ${onDays}`,
        `SELECT parent FROM records WHERE owner=$1::int AND kind='food' AND parent IS NOT NULL AND ${onDays}`,
        ...core(kept("meal"), kept("food", "parent")),
      ]),
    );
    wanted.push(
      named("meal", "meals"),
      childrenOf("food", "meals"),
      dated(["food", "drink", "supplement"]),
    );
  }
  if (has("training")) wanted.push(dated(lanes.training));
  if (has("learning")) wanted.push(dated(lanes.learning));
  if (has("review")) {
    parts.push(
      part("interviewed", [
        `SELECT parent AS id FROM records WHERE owner=$1::int AND kind='stage' AND NOT archived AND ${onDays} AND body->>'stage'='Interviewing'`,
      ]),
    );
    wanted.push(
      dated(lanes.review),
      `${childrenOf("stage", "interviewed")} AND r.body->>'stage'='Interviewing'`,
    );
  }
  if (has("agenda") || has("review")) {
    parts.push(
      part("rounds", [
        has("agenda")
          ? "SELECT parent AS id FROM linked WHERE kind='prep'"
          : "SELECT NULL::text AS id",
        ...core(
          `SELECT id FROM records WHERE owner=$1::int AND ${openInterview}`,
          kept("round"),
        ),
      ]),
      part("applications", [
        named("round", "rounds", "parent AS id"),
        ...(has("review") ? ["SELECT id FROM interviewed"] : []),
        ...core(kept("application"), kept("stage", "parent")),
      ]),
      part("postings", [named("application", "applications", "parent AS id")]),
    );
    wanted.push(
      named("round", "rounds"),
      named("application", "applications"),
      named("posting", "postings"),
    );
  }
  // One row can be wanted for several reasons.
  parts.push(`wanted AS (\n ${wanted.join("\n UNION ")}\n)`);
  const args = [owner, from, to];
  return { parts, args: keep ? [...args, JSON.stringify(keep)] : args };
}

// Every log of one topic, and the interview that it came from.
export const topicRows = (owner: string, id: string): Selection => ({
  parts: [
    "topic AS MATERIALIZED (SELECT id,parent FROM records WHERE owner=$1::int AND kind='topic' AND id=$2)",
    part("round", ["SELECT parent AS id FROM topic"]),
    part("application", [named("round", "round", "parent AS id")]),
    part("posting", [named("application", "application", "parent AS id")]),
    `wanted AS (${[
      childrenOf("log", "topic"),
      named("round", "round"),
      named("application", "application"),
      named("posting", "posting"),
    ].join("\n UNION ")})`,
  ],
  args: [owner, id],
});

// The sessions of one study plan, which can lie on any day or on none, with all
// that is linked to them. A plan holds at most `maxSessions`.
export const studyPlanRows = (owner: string, id: string): Selection => ({
  parts: [
    part("sessions", [
      "SELECT jsonb_array_elements_text(body->'sessions') AS id FROM records WHERE owner=$1::int AND kind='studyPlan' AND id=$2",
    ]),
    part("blocks", [
      `SELECT id FROM entries WHERE owner=$1::int AND ${among("id", "sessions")}`,
    ]),
    part("linked", [
      linkedTo("blocks", "kind,id,parent,seq,pg_column_size(body) AS size"),
    ]),
    part("plans", ["SELECT id FROM linked WHERE kind='plan'"]),
    `wanted AS (${[
      `SELECT ${entryRow("e")} FROM entries e WHERE owner=$1::int AND ${among("id", "blocks")}`,
      `SELECT ${placeOf("r")},kind,id,size FROM linked r`,
      childrenOf("progress", "plans"),
    ].join("\n UNION ")})`,
  ],
  args: [owner, id],
});

export const libraryRows = (
  owner: string,
  view: "life" | "career" | "create",
): Selection => ({
  parts: [
    `wanted AS (SELECT ${recordRow("r")} FROM records r WHERE owner=$1::int AND kind IN (${quoted(view === "career" ? careerKinds : view === "life" ? lifeKinds : createKinds)}))`,
  ],
  args: [owner],
});

// One kind from the latest day back, from below a day on.
export function listRows(
  owner: string,
  kind: Listed,
  before: string,
  after?: string,
): Selection {
  // The place is the day and then the number of the record.
  const beyond = after && [after.slice(0, 10), after.slice(10)];
  return {
    descending: true,
    parts: [
      `wanted AS (
 SELECT (body->>'day')||lpad(seq::text,19,'0') AS k,kind,id,pg_column_size(body) AS size FROM records
 WHERE owner=$1::int AND kind=$2 AND body->>'day'<$3 ${beyond ? "AND (body->>'day',seq)<($4,$5::bigint)" : ""}
 ORDER BY body->>'day' DESC,seq DESC LIMIT ${maxRows + 1}
)`,
    ],
    args: [owner, kind, before, ...(beyond || [])],
  };
}

// Match scalar text, including nested ingredients and exercise steps. Use
// sequence order for stable pagination across dates and undated records.
export function searchRows(
  owner: string,
  text: string,
  before?: string,
): Selection {
  return {
    descending: true,
    parts: [
      `wanted AS (
 SELECT lpad(seq::text,19,'0') AS k, kind,id,pg_column_size(body) AS size FROM records
 WHERE owner=$1::int AND NOT archived ${before ? "AND seq<$3::bigint" : ""}
 AND EXISTS (SELECT 1 FROM jsonb_path_query(body,'strict $.** ? (@.type() == "string")') AS v
 WHERE strpos(lower(v #>> '{}'),lower($2))>0)
 ORDER BY seq DESC LIMIT 31
)`,
    ],
    places: 30,
    args: before ? [owner, text, before] : [owner, text],
  };
}

const photosOnPage = 30;
// Food with a photo, from the latest day back, each with the plan it logs.
export function photoRows(
  owner: string,
  { meal, text }: { meal?: string; text?: string },
  after?: string,
): Selection {
  const args = [owner];
  const arg = (value: string) => "$" + args.push(value);
  const filters = [
    meal &&
      `COALESCE(body->>'meal',CASE body->>'slot' ${slots.map((slot) => `WHEN '${slot}' THEN '${mealOf({ slot })}'`).join(" ")} END)=${arg(meal)}`,
    text &&
      // The photo stands for all the dishes of its meal, each a log of its own.
      `strpos(lower((SELECT string_agg((o.body->>'title')||' '||COALESCE((SELECT string_agg(i->>'name',' ') FROM jsonb_array_elements(o.body->'items') i),''),' ')
 FROM records o WHERE o.owner=$1::int AND o.kind='food' AND NOT o.archived AND o.body->>'day'=records.body->>'day'
 AND o.body->>'slot'=records.body->>'slot' AND o.body->>'meal' IS NOT DISTINCT FROM records.body->>'meal')),lower(${arg(text)}))>0`,
    after &&
      `(body->>'day',seq)<(${arg(after.slice(0, 10))},${arg(after.slice(10))}::bigint)`,
  ].filter(Boolean);
  return {
    descending: true,
    places: photosOnPage,
    parts: [
      `found AS MATERIALIZED (
 SELECT (body->>'day')||lpad(seq::text,19,'0') AS k,id,parent,pg_column_size(body) AS size FROM records
 WHERE owner=$1::int AND kind='food' AND body->>'photo' IS NOT NULL ${filters.map((f) => "AND " + f).join(" ")}
 ORDER BY body->>'day' DESC,seq DESC LIMIT ${photosOnPage + 1}
)`,
      `wanted AS (
 SELECT k,'food' AS kind,id,size FROM found
 UNION ALL SELECT max(f.k),'meal',m.id,max(pg_column_size(m.body)) FROM found f
 CROSS JOIN LATERAL (SELECT id,body FROM records WHERE owner=$1::int AND kind='meal' AND id=f.parent LIMIT 1) m GROUP BY m.id
)`,
    ],
    args,
  };
}

// Entries on one page. Each brings its plans and what was logged in them.
const entriesOnPage = 200;
// Entries from the latest day back, with those that have no day last. An
// interview that a block prepares for is not part of it, since several blocks
// can share one. It comes with the days of the block.
export function entryRows(
  owner: string,
  search: { text: string } | { area: string; from: string } | { removed: true },
  after?: string,
): Selection {
  const [filter, values, by = "day"] =
    "removed" in search
      ? ["removed IS NOT NULL", [], "removed"]
      : "text" in search
        ? [
            "removed IS NULL AND strpos(lower(title||' '||note),lower($2))>0",
            [search.text],
          ]
        : [
            `removed IS NULL AND area=$2 AND day<$3 AND NOT (${openEntry})`,
            [search.area, search.from],
          ];
  const args = [owner, ...values];
  // The place is the day, the time and the ID, each of which can be blank but
  // the last.
  const [day, time] = after?.split(" ", 2) ?? [];
  const beyond =
    after === undefined
      ? ""
      : `AND (${by},at_time,id COLLATE "C")<($${args.length + 1},$${args.length + 2},$${args.length + 3})`;
  if (after !== undefined)
    args.push(day, time, after.slice(day.length + time.length + 2));
  return {
    descending: true,
    places: entriesOnPage,
    parts: [
      `found AS MATERIALIZED (
 SELECT id,${by}||' '||at_time||' '||id AS k,octet_length(note) AS size FROM entries
 WHERE owner=$1::int AND ${filter} ${beyond}
 ORDER BY ${by} DESC,at_time DESC,id COLLATE "C" DESC LIMIT ${entriesOnPage + 1}
)`,
      part("linked", [
        linkedTo(
          "found",
          "body->>'entry' AS entry,kind,id,pg_column_size(body) AS size",
        ),
      ]),
      part("plans", ["SELECT id,entry FROM linked WHERE kind='plan'"]),
      part("logs", [
        childrenOf(
          "progress",
          "plans",
          "parent,kind,id,pg_column_size(body) AS size",
        ),
      ]),
      `wanted AS (
 SELECT k,'entry' AS kind,id,size FROM found
 UNION ALL SELECT f.k,l.kind,l.id,l.size FROM linked l JOIN found f ON f.id=l.entry
 UNION ALL SELECT f.k,l.kind,l.id,l.size FROM logs l JOIN plans p ON p.id=l.parent JOIN found f ON f.id=p.entry
)`,
    ],
    args,
  };
}
