// Everything of one person as a file. It is written while it is read, from one
// moment of the database, so neither side ever holds all of it.
import type { IncomingMessage, ServerResponse } from "node:http";
import { sessionOf, signedIn } from "./accounts.ts";
import type { Home } from "./contracts/household.ts";
import type { Database, Query } from "./database.ts";
import { today } from "./dates.ts";
import { exportedShared, readHome } from "./household.ts";
import { drained, reply } from "./http.ts";
import { entryText, recordText } from "./rows.ts";

// An export keeps a connection for as long as it is downloaded. Two leave the
// other two of the pool for everyone else.
const atOnce = 2;
// Rows taken from the database at a time.
const rowsAtOnce = 200;
const stallMs = 60000;
// In all, so a slow reader cannot keep its connection for good.
const exportMs = 15 * 60000;

const entries = `SELECT ${entryText("e")} AS row FROM entries e WHERE owner=$1::int ORDER BY day,at_time,id COLLATE "C"`;
const records = `SELECT ${recordText("r")} AS row FROM records r WHERE owner=$1::int ORDER BY seq`;
const small = `SELECT (SELECT COALESCE(json_object_agg(day,mode ORDER BY day),'{}') FROM day_modes WHERE owner=$1::int)::text AS modes,
(SELECT COALESCE(json_object_agg(name,slots),'{}') FROM routine_templates WHERE owner=$1::int)::text AS templates`;

// Parts of the file, in order.
async function* written(query: Query, owner: string) {
  // The database keeps its place in the rows, so none are sorted twice.
  async function* rows(sql: string) {
    await query("DECLARE exported NO SCROLL CURSOR FOR " + sql, [owner]);
    for (let separator = ""; ; separator = ",") {
      const next = await query<{ row: string }>(
        `FETCH ${rowsAtOnce} FROM exported`,
      );
      if (!next.length) break;
      yield separator + next.map((r) => r.row).join(",");
    }
    await query("CLOSE exported");
  }
  yield '{"items":[';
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
  return async (req: IncomingMessage, res: ServerResponse) => {
    const owner = await signedIn(database, sessionOf(req));
    if (!owner) return reply(res, [401]);
    if (running.has(owner) || running.size >= atOnce)
      return reply(res, [429, { error: "An export is running. Try again." }]);
    running.add(owner);
    const limit = setTimeout(() => res.destroy(), exportMs);
    try {
      await database.snapshot(async (query) => {
        for await (const text of written(query, owner)) {
          // Nobody is waiting for the rest.
          if (res.destroyed) return;
          if (!res.headersSent)
            res.writeHead(200, {
              "Content-Type": "application/json",
              "Content-Disposition": `attachment; filename="deeksha-${today()}.json"`,
            });
          if (!res.write(text)) await drained(res, stallMs);
        }
      });
      res.end();
    } finally {
      clearTimeout(limit);
      running.delete(owner);
    }
  };
}
