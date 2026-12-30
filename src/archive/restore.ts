// One bounded page of an additive restore. Existing rows (even archived rows)
// always win. The same owner and revision gate applies to preview and commit.
import { restoreRecovery } from "./portable.ts";
import { plain } from "../contracts/checks.ts";
import { validMutation, type Data } from "../contracts/plan.ts";
import { validChanges, type Rec } from "../contracts/records.ts";
import type { Query } from "../db/database.ts";
import type { Routes } from "../http.ts";
import { recordRoutes } from "../planning/records.ts";

const present = `SELECT rev, ARRAY(
 SELECT x.key FROM jsonb_to_recordset($2::jsonb) AS x(kind text,id text,key text)
 WHERE CASE x.kind
 WHEN 'entry' THEN EXISTS(SELECT 1 FROM entries WHERE owner=$1 AND id=x.id)
 WHEN 'mode' THEN EXISTS(SELECT 1 FROM day_modes WHERE owner=$1 AND day=x.id)
 WHEN 'template' THEN EXISTS(SELECT 1 FROM routine_templates WHERE owner=$1 AND name=x.id)
 ELSE EXISTS(SELECT 1 FROM records WHERE owner=$1 AND kind=x.kind AND id=x.id) END
) AS found FROM users WHERE id=$1`;

export function restoreRoute(query: Query): Routes<"restore">["restore"] {
  const { save } = recordRoutes(query);
  return async (owner, { rev, apply, page }) => {
    if (plain(page) && "recovery" in page)
      return restoreRecovery(query, owner, rev, apply, page.recovery);
    if (
      typeof apply !== "boolean" ||
      !plain(page) ||
      !Array.isArray(page.records)
    )
      return [400];
    const mutation = {
      rev,
      data: { items: page.items, modes: page.modes, templates: page.templates },
    };
    if (!validMutation(mutation)) return [400];
    const { items, modes, templates } = mutation.data;
    let rows: Rec[] = [];
    if (page.records.length) {
      if (!validChanges(page.records)) return [400];
      rows = page.records;
    }
    const key = (kind: string, id: string) => kind + "/" + id;
    const name = (kind: string, id: string) => ({
      kind,
      id,
      key: key(kind, id),
    });
    const names = [
      ...items.map((i) => name("entry", i.id)),
      ...Object.keys(modes).map((d) => name("mode", d)),
      ...Object.keys(templates ?? {}).map((t) => name("template", t)),
      ...rows.map((r) => name(r.kind, r.id)),
    ];
    if (!names.length || names.length > 250) return [400];
    const [current] = await query<{ rev: number; found: string[] }>(present, [
      owner,
      JSON.stringify(names),
    ]);
    if (!current || current.rev !== rev) return [409];
    const known = new Set(current.found);
    const fresh = (kind: string, id: string) => !known.has(key(kind, id));
    const data: Data = {
      items: items.filter((i) => fresh("entry", i.id)),
      modes: Object.fromEntries(
        Object.entries(modes).filter(([day]) => fresh("mode", day)),
      ),
      templates: Object.fromEntries(
        Object.entries(templates ?? {}).filter(([t]) => fresh("template", t)),
      ),
    };
    const add = rows.filter((r) => fresh(r.kind, r.id));
    // Binary attachments aren't in the JSON export. Never invent a file on restore.
    if (page.portable !== true)
      for (const r of add) {
        if (r.kind === "food") delete r.body.photo;
        if (r.kind === "asset") r.body.files = [];
        if (r.kind === "recipe") r.body.clip = "";
        if (r.kind === "library" && r.body.demo?.startsWith("file:"))
          r.body.demo = "";
        if (r.kind === "plan")
          for (const step of r.body.steps)
            if (step.demo?.startsWith("file:")) step.demo = "";
      }
    const result = {
      rev: current.rev,
      added: names.length - known.size,
      skipped: known.size,
    };
    if (!apply || !result.added) return [200, result];
    // Any concurrent change between the lookup and the write invalidates rev.
    const response = await save(owner, {
      rev,
      data,
      changes: add.length ? add : undefined,
    });
    if (response[0] !== 200) return response;
    return [200, { ...result, rev: response[1].rev }];
  };
}
