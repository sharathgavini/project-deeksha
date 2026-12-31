import type { Query } from "../../db/database.ts";
import { day, clock, plain } from "../../contracts/checks.ts";
import { instant, type Fold } from "../../contracts/zones.ts";
import { validChanges, type Rec } from "../../contracts/records.ts";
import { validMutation, type Mode } from "../../contracts/plan.ts";
import { shift } from "../../dates.ts";
import type { Plan } from "./store.ts";
import type { Block } from "./blocks.ts";
import { compile } from "./compile.ts";

// Resolve only the requested sources and the exercises of selected routines.
// Neither the assistant nor a proposal supplies an owner or a record body.
async function sources(q: Query, owner: string, blocks: Block[]) {
  const refs = blocks
    .flatMap((b) => [
      b.study?.topic,
      b.rehab,
      b.meal?.recipe,
      b.create?.content,
      b.interview,
    ])
    .filter((x) => typeof x === "string");
  return q<Rec>(
    `WITH chosen AS (
 SELECT kind,id,parent,body,archived FROM records WHERE owner=$1 AND NOT archived
 AND kind IN ('topic','routine','recipe','content','round') AND id IN (SELECT jsonb_array_elements_text($2::jsonb))
)
SELECT * FROM chosen UNION ALL SELECT kind,id,parent,body,archived FROM records
WHERE owner=$1 AND kind='library' AND NOT archived AND (lower(trim(body->>'title')) IN (SELECT jsonb_array_elements_text($3::jsonb)) OR id IN (
SELECT step->>'item' FROM chosen c CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN c.kind='routine' THEN c.body->'steps' ELSE '[]'::jsonb END) step)) LIMIT 501`,
    [
      owner,
      JSON.stringify(refs),
      JSON.stringify(
        blocks.flatMap(
          (b) => b.gym?.map((x) => x.name.trim().toLowerCase()) ?? [],
        ),
      ),
    ],
  );
}
type Slot = {
  day: string;
  time?: string;
  minutes?: number;
  title: string;
  zone?: string;
  fold?: Fold;
};
function range(b: Slot) {
  if (!b.time) return;
  const at = b.zone
    ? instant(b.day, b.time, b.zone, b.fold)
    : Date.parse(b.day + "T" + b.time + ":00+05:30");
  if (!Number.isFinite(at)) throw Error("Invalid time");
  return [at, at + 60000 * (b.minutes || 1)];
}
async function clashes(
  q: Query,
  owner: string,
  start: string,
  blocks: Block[],
) {
  const occupied = await q<Slot>(
    `SELECT day,at_time AS time,(timing->>'minutes')::int AS minutes,title,NULL AS zone,NULL AS fold
FROM entries WHERE owner=$1 AND day BETWEEN $2 AND $3 AND removed IS NULL AND status<>'Skipped'
UNION ALL SELECT body->>'day',body->>'time',(body->>'minutes')::int,coalesce(body->>'title',kind),body->>'zone',body->>'fold'
FROM records WHERE owner=$1 AND NOT archived AND kind IN ('round','session','post') AND body->>'day' BETWEEN $2 AND $3 LIMIT 1001`,
    [owner, shift(start, -2), shift(start, 8)],
  );
  if (occupied.length > 1000) throw Error("Too many scheduled activities");
  const conflicts: string[] = [];
  const seen = new Set<string>();
  for (const b of blocks) {
    const id = [b.day, b.area, b.time, b.title.trim().toLowerCase()].join("/");
    const r = range(b);
    const other = occupied.find((x) => {
      const t = range(x);
      return r && t
        ? r[0] < t[1] && t[0] < r[1]
        : !r &&
            !t &&
            b.day === x.day &&
            b.title.trim().toLowerCase() === x.title.toLowerCase();
    });
    if (other || seen.has(id))
      conflicts.push(
        b.day +
          " " +
          (b.time ?? "") +
          " · " +
          b.title +
          " overlaps " +
          (other?.title ?? b.title),
      );
    occupied.push(b);
    seen.add(id);
  }
  return conflicts;
}

export async function preview(
  q: Query,
  owner: string,
  start: string,
  summary: string,
  blocks: Block[],
): Promise<Plan> {
  const modes: Record<string, Mode> = {},
    before: Record<string, Mode> = {};
  for (const b of blocks) {
    if (
      !plain(b) ||
      !day(b.day) ||
      b.day < start ||
      b.day > shift(start, 6) ||
      (b.time && !clock(b.time))
    )
      throw Error("Outside week");
    if (b.mode) {
      if (modes[b.day] && modes[b.day] !== b.mode)
        throw Error("Contradictory day modes");
      modes[b.day] = b.mode;
    }
  }
  const records = await sources(q, owner, blocks);
  if (records.length > 500) throw Error("Too many sources");
  const built = compile(blocks, records);
  if (
    !validMutation({ rev: 0, data: { items: built.items, modes } }) ||
    (built.records.length && !validChanges(built.records))
  )
    throw Error("Invalid plan");
  for (const r of await q<{ day: string; mode: Mode }>(
    "SELECT day,mode FROM day_modes WHERE owner=$1 AND day BETWEEN $2 AND $3",
    [owner, start, shift(start, 6)],
  )) {
    if (modes[r.day]) before[r.day] = r.mode;
  }
  const conflicts = await clashes(q, owner, start, blocks);
  const display = blocks.map((b) => {
    const id =
      b.rehab ??
      b.meal?.recipe ??
      b.create?.content ??
      b.study?.topic ??
      b.interview;
    const source = records.find((r) => r.id === id);
    const name =
      source && "title" in source.body ? source.body.title : undefined;
    return {
      ...b,
      ...(name ? { source: name } : {}),
      ...(b.mode && before[b.day] ? { previousMode: before[b.day] } : {}),
    };
  });
  return {
    ...built,
    start,
    summary,
    blocks: display,
    modes,
    before,
    conflicts,
  };
}
