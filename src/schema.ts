// Every table, in the order the server creates them. Each statement can run
// again on a database that already has it. Tests build the same database.
import { accountSchema } from "./accounts.ts";
import { schema as plannerSchema } from "./planner.ts";
import { trackSchema } from "./records.ts";
import { mediaSchema } from "./media.ts";
import { homeSchema } from "./household.ts";

export const databaseSchema = [
  ...accountSchema,
  ...plannerSchema,
  ...trackSchema,
  ...mediaSchema,
  ...homeSchema,
];
