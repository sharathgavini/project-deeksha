// Starts the server. Everything else can be imported without starting anything.
import { createServer } from "node:http";
import { createApp } from "./app.ts";
import { readConfig } from "./config.ts";
import { openDatabase } from "./database.ts";
import { databaseSchema } from "./schema.ts";

const config = readConfig(process.env);
const query = await openDatabase(config);
for (const sql of databaseSchema) await query(sql);
createServer(createApp(query, config)).listen(config.port, config.host, () =>
  console.log("Ready on", config.port),
);
