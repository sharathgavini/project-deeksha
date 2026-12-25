import { randomBytes } from "node:crypto";
process.env.ORIGIN = "http://127.0.0.1:3000";
process.env.DEMO = "1";
process.env.INVITE = randomBytes(12).toString("hex");
console.log("Disposable demo. Use invitation:", process.env.INVITE);
await import("../src/server.ts");
