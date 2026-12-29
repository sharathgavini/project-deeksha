import { plain } from "../../../src/contracts/checks.ts";
import type { RestorePage } from "../../../src/contracts/reporting.ts";

// The previous Today dashboard stored its items and day modes without a
// version. Later exports also have templates and records. Never send household
// details, account metadata or credentials from a file to the server.
export function pagesOf(source: unknown): RestorePage[] {
  const invalid = () => {
    throw Error("Choose a Today or Deeksha JSON export.");
  };
  if (!plain(source) || (source.version !== undefined && source.version !== 1))
    return invalid();
  const data = source.data === undefined ? source : source.data;
  if (!plain(data) || !Array.isArray(data.items)) return invalid();
  const modes = data.modes ?? {},
    templates = data.templates ?? {},
    records = source.records ?? data.records ?? [];
  if (!plain(modes) || !plain(templates) || !Array.isArray(records))
    return invalid();
  const pages: RestorePage[] = [];
  const seen = new Set<string>();
  let count = 0,
    size = 0;
  function pageFor(kind: string, id: string, value: unknown) {
    const key = kind + "/" + id;
    if (seen.has(key))
      throw Error("Repeated ID in this file. Remove duplicate rows first.");
    seen.add(key);
    const bytes = JSON.stringify(value).length + id.length + 10;
    if (bytes > 1800000) throw Error("One row exceeds the import limit.");
    if (!count || count === 250 || size + bytes > 1800000) {
      pages.push({
        items: [],
        modes: Object.create(null),
        templates: Object.create(null),
        records: [],
      });
      count = 0;
      size = 0;
    }
    count++;
    size += bytes;
    return pages[pages.length - 1];
  }
  for (const item of data.items) {
    if (!plain(item) || typeof item.id !== "string") return invalid();
    pageFor("entry", item.id, item).items.push(item);
  }
  for (const [day, mode] of Object.entries(modes))
    pageFor("mode", day, mode).modes[day] = mode;
  for (const [name, slots] of Object.entries(templates))
    pageFor("template", name, slots).templates[name] = slots;
  // Keep the order of exported records, which is also the order of creation.
  for (const r of records) {
    if (!plain(r) || typeof r.id !== "string" || typeof r.kind !== "string")
      return invalid();
    pageFor(r.kind, r.id, r).records.push(r);
  }
  if (!pages.length) throw Error("No private rows to restore.");
  return pages;
}
