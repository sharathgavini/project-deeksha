import type { Query, OwnDatabase } from "../../db/database.ts";
import type { WeekReview } from "../../contracts/access.ts";
import type { Item, Mode } from "../../contracts/plan.ts";
import type { Rec } from "../../contracts/records.ts";
import { recordRoutes } from "../records.ts";
import { today } from "../../dates.ts";
import { isSharedBlock } from "./blocks.ts";

export type Plan = Pick<
  WeekReview,
  "start" | "summary" | "blocks" | "groceries" | "conflicts"
> & {
  items: Item[];
  records: Rec[];
  modes: Record<string, Mode>;
  before: Record<string, Mode>;
};
export type Stored = {
  id: string;
  rev: number;
  state: string;
  plan: Plan;
  fingerprint: string;
};
export function atomic<T>(query: Query, work: (tx: Query) => Promise<T>) {
  const db = query as OwnDatabase;
  if (typeof db.transaction !== "function")
    throw Error("Weekly planning requires transactions");
  return db.transaction(work);
}

export async function reviewWeeks(
  query: Query,
  owner: string,
): Promise<WeekReview[]> {
  return query<WeekReview>(
    `SELECT w.id,w.plan->>'start' AS start,w.plan->>'summary' AS summary,
w.plan->'blocks' AS blocks,w.plan->'groceries' AS groceries,w.plan->'conflicts' AS conflicts,
w.state AS status, w.rev<>u.rev AS stale
FROM week_requests w JOIN access_keys k ON k.id=w.grant_id JOIN users u ON u.id=k.owner
WHERE k.owner=$1 AND k.expires>now() AND w.state IN ('pending','approved','undo')
ORDER BY (w.state='approved'),w.created DESC LIMIT 10`,
    [owner],
  );
}

// Serialize owner decisions and proposal replacements. The normal save route
// validates references, applies the revision fence, and advances it just once.
export async function decideWeek(
  query: Query,
  owner: string,
  id: string,
  action: string,
) {
  return atomic(query, async (tx) => {
    const [user] = await tx<{ rev: number }>(
      "SELECT rev FROM users WHERE id=$1 FOR UPDATE",
      [owner],
    );
    const [w] = await tx<Stored>(
      `SELECT w.* FROM week_requests w JOIN access_keys k ON k.id=w.grant_id
 WHERE k.owner=$1 AND k.expires>now() AND w.id=$2 AND k.scopes ? 'planning' FOR UPDATE OF w,k`,
      [owner, id],
    );
    if (!w || !user) return false;
    if (action === "rejectWeek") {
      if (w.state !== "pending" && w.state !== "undo") return false;
      await tx("UPDATE week_requests SET state=$2 WHERE id=$1", [
        id,
        w.state === "undo" ? "approved" : "rejected",
      ]);
      return true;
    }
    if (w.rev !== user.rev || w.plan.conflicts.length) return false;
    const undo = action === "undoWeek" || w.state === "undo";
    if (
      action === "undoWeek"
        ? w.state !== "approved"
        : w.state !== (action === "approveUndo" ? "undo" : "pending")
    )
      return false;
    const { items, records, modes, before } = w.plan;
    const rows = undo ? items.map((i) => ({ ...i, removed: today() })) : items;
    const changes = undo
      ? records.map((r) => ({ ...r, archived: true }))
      : records;
    const fresh = undo
      ? undefined
      : [
          ...items.map((i) => ({ kind: "entry", id: i.id })),
          ...records.map(({ kind, id }) => ({ kind, id })),
        ];
    const [code] = await recordRoutes(tx).save(owner, {
      rev: w.rev,
      data: { items: rows, modes: undo ? before : modes },
      ...(changes.length ? { changes } : {}),
      fresh,
    });
    if (code !== 200) return false;
    if (undo) {
      const unset = Object.keys(modes).filter((day) => !(day in before));
      await tx(
        "DELETE FROM day_modes WHERE owner=$1 AND day IN (SELECT jsonb_array_elements_text($2::jsonb))",
        [owner, JSON.stringify(unset)],
      );
    }
    // Sync shared household activities (marked shared, meal, or "gym with wife").
    const [member] = await tx<{ household: number }>(
      "SELECT household FROM members WHERE owner=$1::int",
      [owner],
    );
    if (member) {
      for (const [i, b] of w.plan.blocks.entries()) {
        if (!isSharedBlock(b)) continue;
        const eventId = `plan-${w.id}-${i}`;
        const body = {
          day: b.day,
          time: b.time ?? "",
          minutes: typeof b.minutes === "number" ? b.minutes : null,
          title: b.title,
          area: b.area,
          note: b.note ?? "",
        };
        await tx(
          `INSERT INTO shared_records(household,kind,id,archived,body,author)
 VALUES ($1::int,'event',$2,${undo ? "true" : "false"},$3::jsonb,$4::int)
 ON CONFLICT(household,kind,id) DO UPDATE SET archived=excluded.archived,body=excluded.body,author=excluded.author`,
          [String(member.household), eventId, JSON.stringify(body), owner],
        );
      }
      await tx("UPDATE households SET rev=rev+1 WHERE id=$1::int", [
        String(member.household),
      ]);
    }
    await tx("UPDATE week_requests SET state=$2,rev=rev+1 WHERE id=$1", [
      id,
      undo ? "undone" : "approved",
    ]);
    return true;
  });
}
