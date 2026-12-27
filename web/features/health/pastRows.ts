import type { Listed } from "../../../src/contracts/history.ts";
import type { Rec } from "../../../src/contracts/records.ts";
import {
  useAccountFacts,
  usePages,
  type Status,
  type Turning,
} from "../../shared/history.ts";
import { children } from "../../shared/records.ts";

// Rows of one kind: those of the weeks that came with the account, or a page of
// the ones before. Archived ones are part of it. The rows are the ones on
// screen, so an edit shows at once.
export function usePast<K extends Listed>(
  records: Rec[],
  kind: K,
): Status & Turning & { rows: Rec<K>[] } {
  const { from, older } = useAccountFacts();
  const { shown, page, ...pages } = usePages(
    { view: "list", kind, before: from },
    { older: older.kinds.includes(kind) },
  );
  const named = new Set(page?.records.map((r) => r.kind + r.id));
  const rows = (children(records, kind) as Rec<Listed>[]).filter((r) =>
    shown ? named.has(r.kind + r.id) : r.body.day >= from,
  );
  return { ...pages, rows: rows as Rec<K>[] };
}
