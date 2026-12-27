// Starts the server. Everything else can be imported without starting anything.
import { createServer } from "node:http";
import { createApp } from "./app.ts";
import { readConfig } from "./config.ts";
import { openDatabase, waitForDatabase } from "./database.ts";
import { databaseSchema } from "./schema.ts";

const config = readConfig(process.env);
const query = await openDatabase(config);
if (!config.demo) await waitForDatabase(query);
for (const sql of databaseSchema) await query(sql);
const server = createServer(createApp(query, config));
server.listen(config.port, config.host, () =>
  console.log("Ready on", config.port),
);
// In a container nothing else reacts to a stop. Docker would wait ten seconds
// and then end the server in the middle of whatever it was answering.
process.once("SIGTERM", () => server.close(() => process.exit()));
