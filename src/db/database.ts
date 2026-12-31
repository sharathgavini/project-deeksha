import pg from "pg";
import { logFailure } from "../log.ts";

// The caller names the row that its statement returns. Values always travel as
// arguments, never inside the statement.
export type Query = <Row = Record<string, unknown>>(
  sql: string,
  args?: Args,
) => Promise<Row[]>;
type Args = (string | Buffer)[];
// Statements normally stand alone. A snapshot runs several that all see the
// database as it was at the first one. It cannot write, and it keeps one
// connection until `work` ends, so `work` never waits without a limit.
export type Database = Query & {
  snapshot: <T>(work: (query: Query) => Promise<T>) => Promise<T>;
};
// Only what starts the server also writes in several statements. Everything that
// `work` writes lands together or not at all.
export type OwnDatabase = Database & {
  transaction: <T>(work: (query: Query) => Promise<T>) => Promise<T>;
};
const isolation = "ISOLATION LEVEL REPEATABLE READ READ ONLY";

// The parts of PGlite that are used here, since production does not have it.
type Lite = {
  query: <Row>(sql: string, args: Args) => Promise<{ rows: Row[] }>;
};
export function liteDatabase(
  db: Lite & { transaction: <T>(work: (tx: Lite) => Promise<T>) => Promise<T> },
): OwnDatabase {
  const on =
    (lite: Lite): Query =>
    async <Row>(sql: string, args: Args = []) =>
      (await lite.query<Row>(sql, args)).rows;
  return Object.assign(on(db), {
    snapshot: <T>(work: (query: Query) => Promise<T>) =>
      db.transaction(async (tx) => {
        await tx.query("SET TRANSACTION " + isolation, []);
        return work(on(tx));
      }),
    transaction: <T>(work: (query: Query) => Promise<T>) =>
      db.transaction((tx) => work(on(tx))),
  });
}

// PGlite runs inside the process and is only for the demo and tests, so the
// production image does not contain it.
async function openDemo(): Promise<OwnDatabase> {
  const { PGlite } = await import("@electric-sql/pglite");
  return liteDatabase(new PGlite());
}
function openPool(connectionString?: string): OwnDatabase {
  // Four connections suit a household and a small server.
  const pool = new pg.Pool({
    connectionString,
    max: 4,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
  });
  // Without a listener, an idle connection that drops would stop the server.
  // The pool opens a new one when it is needed.
  pool.on("error", (error) => logFailure("database connection", error));
  const on =
    (client: pg.Pool | pg.PoolClient): Query =>
    async <Row>(sql: string, args: Args = []) =>
      (await client.query(sql, args)).rows as Row[];
  const within =
    (begin: string) =>
    async <T>(work: (query: Query) => Promise<T>) => {
      const client = await pool.connect();
      // A connection that drops between two statements has no other listener.
      const dropped = (error: Error) =>
        logFailure("database connection", error);
      client.on("error", dropped);
      let failed = true;
      try {
        await client.query(begin);
        const result = await work(on(client));
        await client.query("COMMIT");
        failed = false;
        return result;
      } finally {
        client.off("error", dropped);
        // Closing the connection also ends what was left open in it.
        client.release(failed);
      }
    };
  return Object.assign(on(pool), {
    snapshot: within("BEGIN " + isolation),
    transaction: within("BEGIN"),
  });
}
export const openDatabase = ({
  demo,
  databaseUrl,
}: {
  demo: boolean;
  databaseUrl?: string;
}) => (demo ? openDemo() : openPool(databaseUrl));

// A host restart can start both containers before Docker DNS or PostgreSQL is ready.
// Retry only a read-only probe. Schema statements and user writes run once.
export async function waitForDatabase(query: Query, delayMs = 1000) {
  const transient = new Set([
    "ENOTFOUND",
    "EAI_AGAIN",
    "ECONNREFUSED",
    "ECONNRESET",
    "57P03",
  ]);
  for (let attempt = 1; ; attempt++) {
    try {
      await query("SELECT 1");
      return;
    } catch (error) {
      if (
        attempt >= 10 ||
        !(error instanceof Error) ||
        !("code" in error) ||
        !transient.has(String(error.code))
      )
        throw error;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}
