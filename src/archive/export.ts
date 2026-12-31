// Everything of one person as a file. It is written while it is read, from one
// moment of the database, so neither side ever holds all of it.
import type { IncomingMessage, ServerResponse } from "node:http";
import { sessionOf, signedIn } from "../auth/accounts.ts";
import type { Home } from "../contracts/household.ts";
import type { Database, Query } from "../db/database.ts";
import { today } from "../dates.ts";
import { exportedShared, readHome } from "../household/household.ts";
import { drained, reply } from "../http.ts";
import { archiveParts } from "./portable.ts";
import { entryText, recordText } from "../db/rows.ts";

// An export keeps a connection for as long as it is downloaded. Two leave the
// other two of the pool for everyone else.
const atOnce = 2;
// Rows taken from the database at a time.
const rowsAtOnce = 200;
// A row of more bytes is read on its own. Nothing limits the note of an entry
// but the size of a request, and 200 of those would not fit in the memory of the
// server. In bytes, since a character can take four of them.
const longRow = 50000;
const stallMs = 60000;
// In all, so a slow reader cannot keep its connection for good.
const exportMs = 15 * 60000;

// Rows of one table: what to write for each, and how to find one of them again.
type Rows = {
  text: string;
  kind: string;
  id: string;
  from: string;
  order: string;
};
const entries: Rows = {
  text: entryText("e"),
  kind: "'entry'",
  id: "e.id",
  from: "entries e WHERE owner=$1::int",
  order: `day,at_time,id COLLATE "C"`,
};
const records: Rows = {
  text: recordText("r"),
  kind: "r.kind",
  id: "r.id",
  from: "records r WHERE owner=$1::int",
  order: "seq",
};
const small = `SELECT (SELECT COALESCE(json_object_agg(day,mode ORDER BY day),'{}') FROM day_modes WHERE owner=$1::int)::text AS modes,
(SELECT COALESCE(json_object_agg(name,slots),'{}') FROM routine_templates WHERE owner=$1::int)::text AS templates`;

// Parts of the file, in order.
async function* written(query: Query, owner: string, archive: boolean) {
  // The database keeps its place in the rows, so none are sorted twice.
  async function* rows({ text: opened, kind, id, from, order }: Rows) {
    await query(
      `DECLARE exported NO SCROLL CURSOR FOR
SELECT CASE WHEN octet_length(row)<=${longRow} THEN row END AS row,kind,id
FROM (SELECT (${opened})::text AS row,${kind} AS kind,${id} AS id FROM ${from} ORDER BY ${order}) x`,
      [owner],
    );
    for (let separator = ""; ;) {
      const next = await query<{
        row: string | null;
        kind: string;
        id: string;
      }>(`FETCH ${rowsAtOnce} FROM exported`);
      if (!next.length) break;
      let text = "";
      for (const r of next) {
        if (r.row !== null) {
          text += separator + r.row;
        } else {
          if (text) yield text;
          text = "";
          const [long] = await query<{ row: string }>(
            `SELECT (${opened})::text AS row FROM ${from} AND ${kind}=$2 AND ${id}=$3`,
            [owner, r.kind, r.id],
          );
          yield separator + long.row;
        }
        separator = ",";
      }
      if (text) yield text;
    }
    await query("CLOSE exported");
  }
  if (archive) {
    yield* archiveParts(query, owner);
    // Reuse the snapshot cursors. Split at row boundaries, including long rows.
    for (const [label, source] of [
      ["items", entries],
      ["records", records],
    ] as const) {
      for await (const chunk of rows(source)) {
        yield `{"${label}":[${chunk.replace(/^,/, "")}]}\n`;
      }
    }
    const [{ modes, templates }] = await query<{
      modes: string;
      templates: string;
    }>(small, [owner]);
    yield `{"items":[],"modes":${modes},"templates":${templates}}\n`;
    const [home] = await query<Home>(readHome, [owner, "0001-01-01", ""]);
    if (home) {
      const { shared: _, ...about } = home;
      yield JSON.stringify({ household: about }) + "\n";
      for await (const chunk of rows(exportedShared))
        yield `{"shared":[${chunk.replace(/^,/, "")}]}\n`;
    }
    yield '{"complete":true}\n';
    return;
  }
  yield '{"version":1,"items":[';
  yield* rows(entries);
  const [{ modes, templates }] = await query<{
    modes: string;
    templates: string;
  }>(small, [owner]);
  yield `],"modes":${modes},"templates":${templates},"records":[`;
  yield* rows(records);
  yield "]";
  // The first possible day, with the shared rows left for later.
  const [home] = await query<Home>(readHome, [owner, "0001-01-01", ""]);
  if (home) {
    const { shared: _, ...about } = home;
    yield `,"home":${JSON.stringify(about).slice(0, -1)},"shared":[`;
    yield* rows(exportedShared);
    yield "]}";
  }
  yield "}";
}

export function exportRoute(database: Database) {
  const running = new Set<string>();
  return async (
    req: IncomingMessage,
    res: ServerResponse,
    expected: string,
    archive = false,
  ) => {
    const owner = await signedIn(database, sessionOf(req));
    // The session grants access. The displayed account can only restrict it.
    if (owner !== expected) return reply(res, [401]);
    if (running.has(owner) || running.size >= atOnce)
      return reply(res, [429, { error: "An export is running. Try again." }]);
    running.add(owner);
    const limit = setTimeout(() => res.destroy(), exportMs);
    try {
      await database.snapshot(async (query) => {
        for await (const text of written(query, owner, archive)) {
          // Nobody is waiting for the rest.
          if (res.destroyed) return;
          if (!res.headersSent)
            res.writeHead(200, {
              "Content-Type": archive
                ? "application/x-ndjson"
                : "application/json",
              "Content-Disposition": `attachment; filename="deeksha-${today()}.${archive ? "jsonl" : "json"}"`,
            });
          // As bytes. Node counts a string in bytes before it is sent and in
          // characters after, and can then wait for a `drain` that never comes.
          if (!res.write(Buffer.from(text))) await drained(res, stallMs);
        }
      });
      res.end();
    } finally {
      clearTimeout(limit);
      running.delete(owner);
    }
  };
}
