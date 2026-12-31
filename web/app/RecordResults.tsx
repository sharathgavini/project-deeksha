import { usePages } from "../shared/history.ts";
import { Loaded, Turns } from "../ui/Loaded.tsx";
import { useSettled } from "./useEntryPages.ts";

// Keep related values together when a match is inside a list of steps or foods.
function fields(value: unknown, name = ""): string[] {
  if (value && typeof value === "object")
    return Object.entries(value).flatMap(([key, part]) =>
      fields(
        part,
        Array.isArray(value)
          ? name
          : key.replace(/[A-Z]/g, (c) => " " + c.toLowerCase()),
      ),
    );
  return value == null || value === "" ? [] : [name + " · " + String(value)];
}

export default function RecordResults({ text }: { text: string }) {
  const settled = useSettled(text);
  const pages = usePages(settled === text ? { view: "search", text } : null, {
    local: false,
  });
  if (settled !== text) return null;
  return (
    <Loaded {...pages}>
      {!!pages.page?.records.length && (
        <section aria-label="Matching records">
          <h2>Records</h2>
          <Turns what="records" {...pages} />
          {pages.page.records
            .slice()
            .reverse()
            .map((record) => {
              const values = fields(record.body);
              const match =
                values.find((v) =>
                  v.toLowerCase().includes(text.toLowerCase()),
                ) ?? values[0];
              const start = Math.max(
                0,
                match.toLowerCase().indexOf(text.toLowerCase()) - 45,
              );
              return (
                <details
                  key={record.kind + ":" + record.id}
                  style={{ overflowWrap: "anywhere" }}
                >
                  <summary>
                    {record.kind} · {start > 0 ? "…" : ""}
                    {match.slice(start, start + 150)}
                    {match.length > start + 150 ? "…" : ""}
                  </summary>
                  {values.map((value, i) => (
                    <p key={i}>{value}</p>
                  ))}
                </details>
              );
            })}
        </section>
      )}
    </Loaded>
  );
}
