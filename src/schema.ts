// Every table, in the order the server creates them. Each statement can run
// again on a database that already has it. Tests build the same database.
import { schema as plannerSchema } from "./planner.ts";
import { trackSchema } from "./track.ts";
import { mediaSchema } from "./media.ts";
import { homeSchema } from "./home.ts";

export const accountSchema = [
  "CREATE TABLE IF NOT EXISTS users(id serial primary key, name text unique, salt text, digest text, rev int default 0, data jsonb)",
  "CREATE TABLE IF NOT EXISTS sessions(token text primary key, owner int references users(id), expires timestamptz)",
];
export const databaseSchema = [
  ...accountSchema,
  ...plannerSchema,
  ...trackSchema,
  ...mediaSchema,
  ...homeSchema,
];
