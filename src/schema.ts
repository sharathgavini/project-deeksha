// Every table, in the order the server creates them, and the version that a
// database has. Tests build the same database.
import { accountSchema } from "./auth/accounts.ts";
import type { OwnDatabase } from "./db/database.ts";
import { schema as plannerSchema } from "./planning/planner.ts";
import { trackSchema } from "./planning/records.ts";
import { photoSchema } from "./media/photos.ts";
import { mediaSchema } from "./media/media.ts";
import { homeSchema } from "./household/household.ts";

// Each step runs once, in this order. A step that was released never changes
// and never goes: what comes next is a new one at the end. A step only adds and
// never takes anything away.
//
// The first one can run on a database that already has it all or a part of it.
// That is how a database from before there were versions gets its number.
const schemaSteps: readonly (readonly string[])[] = [
  [
    ...accountSchema,
    ...plannerSchema,
    ...trackSchema,
    ...mediaSchema,
    ...homeSchema,
  ],
];
// A restored backup has rows and no statistics. PostgreSQL then takes the
// wrong index for each row of a page, which made a start take seconds instead
// of a tenth of one. Counting again takes well under a second.
const countRows = "ANALYZE entries,day_modes,records,shared_records";

// Runs on every start and adds nothing twice. This is not a step, since a new
// version would keep the app from before from starting, and that one has to
// start again when this one is taken back. It never looks at these.
import { accessSchema } from "./auth/access.ts";
import { garminSchema } from "./health/garmin.ts";
import { dailyNoteSchema } from "./planning/dailyNote.ts";
import { calendarSchema } from "./planning/calendar.ts";
import { oauthSchema } from "./auth/oauth.ts";
const additions = [
  ...photoSchema,
  ...accessSchema,
  ...oauthSchema,
  ...calendarSchema,
  ...garminSchema,
  ...dailyNoteSchema,
];
export const databaseSchema = [...schemaSteps.flat(), ...additions, countRows];

// Any number that nothing else locks.
const lock = "SELECT pg_advisory_xact_lock(7304051)";

// Brings the database to the version of this app. All missing steps land
// together or not at all, and a second server waits for the first.
export async function updateSchema(
  database: OwnDatabase,
  steps: readonly (readonly string[])[] = schemaSteps,
  added: readonly string[] = steps === schemaSteps ? additions : [],
) {
  await database.transaction(async (query) => {
    await query(lock);
    await query(
      "CREATE TABLE IF NOT EXISTS schema_version(version int PRIMARY KEY, applied timestamptz NOT NULL DEFAULT now())",
    );
    const [{ version }] = await query<{ version: number }>(
      "SELECT COALESCE(max(version),0)::int AS version FROM schema_version",
    );
    if (version > steps.length)
      throw Error(
        `The database has version ${version} and this app only knows ${steps.length}. Start the newer app again. Nothing was changed.`,
      );
    for (let next = version; next < steps.length; next++) {
      for (const sql of steps[next]) await query(sql);
      await query("INSERT INTO schema_version(version) VALUES($1::int)", [
        String(next + 1),
      ]);
    }
    for (const sql of added) await query(sql);
  });
  await database(countRows);
}
