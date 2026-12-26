import pg from "pg";
import { logFailure } from "./log.ts";

// The caller names the row that its statement returns. Values always travel as
// arguments, never inside the statement.
export type Query = <Row = Record<string, unknown>>(
  sql: string,
  args?: (string | Buffer)[],
) => Promise<Row[]>;

// PGlite runs inside the process and is only for the demo and tests, so the
// production image does not contain it.
async function openDemo(): Promise<Query> {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite();
  return async <Row>(sql: string, args: (string | Buffer)[] = []) =>
    (await db.query<Row>(sql, args)).rows;
}
function openPool(connectionString?: string): Query {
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
  return async <Row>(sql: string, args: (string | Buffer)[] = []) =>
    (await pool.query(sql, args)).rows as Row[];
}
export const openDatabase = ({
  demo,
  databaseUrl,
}: {
  demo: boolean;
  databaseUrl?: string;
}) => (demo ? openDemo() : openPool(databaseUrl));
