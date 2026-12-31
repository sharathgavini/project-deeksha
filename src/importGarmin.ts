// Operator-only input, never a public route. Run once per scheduled import.
import pg from "pg";
import { saveGarmin } from "./health/garmin.ts";
import type { Query } from "./db/database.ts";

async function run() {
  const [owner, name] = process.argv.slice(2);
  if (!process.env.DATABASE_URL || !name || !/^[1-9][0-9]*$/.test(owner))
    throw Error();
  let raw = "";
  process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin) {
    raw += chunk;
    if (raw.length > 500000) throw Error();
  }
  const packet = JSON.parse(raw);
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 5000,
    statement_timeout: 15000,
  });
  await client.connect();
  try {
    const query: Query = async (sql, args) =>
      (await client.query(sql, args)).rows;
    const result = await saveGarmin(query, owner, name, packet);
    console.log(
      "Garmin import complete:",
      result.days,
      "days checked,",
      result.activities,
      "activities",
    );
  } finally {
    await client.end();
  }
}
run().catch(() => {
  console.error(
    "Garmin import failed. Verify the target account ID and username, archive output and database.",
  );
  process.exitCode = 1;
});
