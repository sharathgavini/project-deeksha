import {
  titleLimit,
  noteLimit,
  withinLimits,
  type Data,
  type Slot,
} from "../contracts/plan.ts";
import type { Query } from "../db/database.ts";

// Only oversized fields need an extra read. The subsequent write checks the
// same owner's revision, so another save cannot change the allowance mid-edit.
export async function allowedLengths(query: Query, owner: string, data: Data) {
  const oversized = data.items.filter((item) => !withinLimits(item));
  if (oversized.length) {
    const rows = await query<{ id: string; title: string; note: string }>(
      "SELECT id,title,note FROM entries WHERE owner=$1 AND id IN (SELECT jsonb_array_elements_text($2::jsonb))",
      [owner, JSON.stringify(oversized.map((i) => i.id))],
    );
    const saved = new Map(rows.map((r) => [r.id, r]));
    for (const item of oversized) {
      const old = saved.get(item.id);
      if (
        !old ||
        item.title.length > Math.max(titleLimit, old.title.length) ||
        item.note.length > Math.max(noteLimit, old.note.length)
      )
        return false;
    }
  }
  for (const [name, slots] of Object.entries(data.templates ?? {})) {
    if (!slots.some((s) => s.title.length > titleLimit)) continue;
    const [old] = await query<{ slots: Slot[] }>(
      "SELECT slots FROM routine_templates WHERE owner=$1 AND name=$2",
      [owner, name],
    );
    for (const slot of slots) {
      const prior = old?.slots.find((s) => s.key === slot.key);
      if (slot.title.length > Math.max(titleLimit, prior?.title.length ?? 0))
        return false;
    }
  }
  return true;
}
