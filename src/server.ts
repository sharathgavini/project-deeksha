import { validMutation } from "./planTypes.ts";
import { schema, read, write } from "./planner.ts";
import { previewJobs, refsOf, validChanges } from "./trackTypes.ts";
import {
  trackSchema,
  missingRefs,
  readRecords,
  writeRecords,
  writeBoth,
  importRecords,
} from "./track.ts";
import {
  addMedia,
  findMedia,
  inspect,
  limits,
  listMedia,
  mediaRow,
  mediaSchema,
  readPart,
} from "./media.ts";
import { homeSchema, household, readHome } from "./home.ts";
import { createServer, type IncomingMessage } from "node:http";
import {
  randomBytes,
  randomUUID,
  createHash,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import pg from "pg";
const { DATABASE_URL, INVITE, ORIGIN, DEMO, LOCAL_MODEL_URL, LOCAL_MODEL } =
  process.env;
if (!INVITE || INVITE.length < 16 || !ORIGIN || (!DEMO && !DATABASE_URL))
  throw Error("Set INVITE, ORIGIN and DATABASE_URL");
const demo = DEMO === "1";
if (!demo && !ORIGIN.startsWith("https://"))
  throw Error("Require HTTPS through your reverse proxy");
if (demo && !ORIGIN.startsWith("http://127.0.0.1:"))
  throw Error("Demo is loopback only");
const db = demo
  ? new (await import("@electric-sql/pglite")).PGlite()
  : new pg.Pool({
      connectionString: DATABASE_URL,
      max: 4,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
    });
const query = async (sql: string, args: (string | Buffer)[] = []) =>
  (demo
    ? await (db as import("@electric-sql/pglite").PGlite).query(sql, args)
    : await (db as pg.Pool).query(sql, args)
  ).rows as Record<string, any>[];
for (const sql of [
  "CREATE TABLE IF NOT EXISTS users(id serial primary key, name text unique, salt text, digest text, rev int default 0, data jsonb)",
  "CREATE TABLE IF NOT EXISTS sessions(token text primary key, owner int references users(id), expires timestamptz)",
  ...schema,
  ...trackSchema,
  ...mediaSchema,
  ...homeSchema,
])
  await query(sql);
const token = () => randomBytes(32).toString("hex");
const hash = (x: string) => createHash("sha256").update(x).digest("hex");
const derive = async (x: string, s: string) =>
  ((await promisify(scrypt)(x, s, 64)) as Buffer).toString("hex");
const session = (req: IncomingMessage) =>
  hash(req.headers.cookie?.match(/(?:^|; )deeksha=([a-f0-9]{64})/)?.[1] || "");
// Uploads are held in memory while they are checked, so take one at a time.
let uploading = false;
const tries = new Map<string, number[]>();
const server = createServer(async (req, res) => {
  const path = req.url || "/";
  const reply = (code: number, data: unknown = {}) => {
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  );
  try {
    if (
      req.method === "GET" &&
      (path === "/" || /^\/assets\/[\w.-]+\.(js|css)$/.test(path))
    ) {
      if (path !== "/")
        res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
      const file = await readFile(
        "web/dist" + (path === "/" ? "/index.html" : path),
      );
      res.setHeader(
        "Content-Type",
        path === "/"
          ? "text/html"
          : path.endsWith(".js")
            ? "text/javascript"
            : "text/css",
      );
      return res.end(file);
    }
    const file = path.match(/^\/media\/([a-f0-9-]{36})$/)?.[1];
    if (req.method === "GET" && file) {
      const key = session(req);
      const [found] = await query(findMedia, [key, file]);
      // The same answer for a missing file and for someone else's.
      if (!found) return reply(404);
      const tag = `"${file}"`;
      res.setHeader("Cache-Control", "private, no-cache");
      res.setHeader("ETag", tag);
      res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
      res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
      if (req.headers["if-none-match"] === tag) {
        res.writeHead(304);
        return res.end();
      }
      // Safari plays video only from a server that answers ranges.
      const range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
      let from = 0,
        to = found.size - 1;
      if (range && (range[1] || range[2])) {
        if (range[1]) {
          from = Number(range[1]);
          if (range[2]) to = Math.min(to, Number(range[2]));
        } else from = Math.max(0, found.size - Number(range[2]));
        if (from > to) {
          res.setHeader("Content-Range", `bytes */${found.size}`);
          return reply(416);
        }
        res.statusCode = 206;
        res.setHeader("Content-Range", `bytes ${from}-${to}/${found.size}`);
      }
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Content-Type", found.type);
      res.setHeader("Content-Length", to - from + 1);
      const part = 262144;
      for (let at = from; at <= to && !res.destroyed; at += part) {
        const [row] = await query(readPart, [
          key,
          file,
          String(at + 1),
          String(Math.min(part, to - at + 1)),
        ]);
        if (!row) return res.destroy();
        if (!res.write(row.part) && !res.destroyed)
          await new Promise<void>((next) => {
            const go = () => {
              res.off("drain", go).off("close", go);
              next();
            };
            res.on("drain", go).on("close", go);
          });
      }
      return res.end();
    }
    if (req.method !== "POST" || req.headers.origin !== ORIGIN)
      return reply(403);
    if (path.startsWith("/media?")) {
      if (req.headers["content-type"] !== "application/octet-stream")
        return reply(403);
      const [u] = await query(
        "SELECT owner FROM sessions WHERE token=$1 AND expires>now()",
        [session(req)],
      );
      if (!u) return reply(401);
      if (uploading)
        return reply(429, { error: "Another upload is running. Try again." });
      uploading = true;
      try {
        const parts: Buffer[] = [];
        let size = 0;
        for await (const part of req) {
          size += part.length;
          // A browser reads the answer only once it has sent the file, so the
          // rest is read and dropped, within reason.
          if (size <= limits.size) parts.push(part);
          else if (size > limits.size * 4) break;
          else parts.length = 0;
        }
        if (size > limits.size)
          return reply(413, { error: "Keep the file to 5 MB or less." });
        const bytes = Buffer.concat(parts);
        const checked = inspect(bytes);
        if ("error" in checked) return reply(400, checked);
        const name = new URLSearchParams(path.split("?")[1]).get("name") ?? "";
        const [saved] = await query(addMedia, [
          ...mediaRow(String(u.owner), name, bytes),
          checked.type,
          String(size),
          bytes,
        ]);
        return saved
          ? reply(200, saved)
          : reply(400, { error: "Your uploads have reached 100 MB." });
      } finally {
        uploading = false;
      }
    }
    if (req.headers["content-type"] !== "application/json") return reply(403);
    let raw = "";
    req.setEncoding("utf8");
    for await (const part of req) {
      raw += part;
      if (raw.length > 2000000) return reply(413);
    }
    const b = JSON.parse(raw);
    const cookie = (v: string) =>
      res.setHeader(
        "Set-Cookie",
        "deeksha=" +
          v +
          "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
          (v ? 604800 : 0) +
          (demo ? "" : "; Secure"),
      );
    if (path === "/login" || path === "/join") {
      const name = String(b.name).trim().toLowerCase();
      if (
        !/^[a-z0-9._-]{2,50}$/.test(name) ||
        typeof b.password !== "string" ||
        b.password.length < 12 ||
        b.password.length > 150
      )
        return reply(400);
      if (tries.size >= 500) {
        for (const [n, attempts] of tries)
          if (Date.now() - attempts.at(-1)! > 60000) tries.delete(n);
        if (tries.size >= 500 && !tries.has(name)) return reply(429);
      }
      const now = Date.now(),
        recent = (tries.get(name) || []).filter((t) => now - t < 60000);
      if (recent.length >= 6) return reply(429);
      tries.set(name, [...recent, now]);
      if (path === "/join") {
        if (
          !timingSafeEqual(
            Buffer.from(hash(String(b.invite))),
            Buffer.from(hash(INVITE)),
          )
        )
          return reply(403);
        const salt = token();
        if (
          !(
            await query(
              "INSERT INTO users(name,salt,digest) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id",
              [name, salt, await derive(b.password, salt)],
            )
          ).length
        )
          return reply(409);
      }
      const [u] = await query(
        "SELECT id,salt,digest FROM users WHERE name=$1",
        [name],
      );
      const digest = await derive(b.password, u?.salt || token());
      if (!u || !timingSafeEqual(Buffer.from(u.digest), Buffer.from(digest)))
        return reply(401);
      const t = token();
      await query(
        "WITH cleanup AS (DELETE FROM sessions WHERE expires<=now()) INSERT INTO sessions VALUES($1,$2,now()+interval '7 days')",
        [hash(t), String(u.id)],
      );
      cookie(t);
      return reply(200);
    }
    const key = session(req);
    if (path === "/logout") {
      await query("DELETE FROM sessions WHERE token=$1", [key]);
      cookie("");
      return reply(200);
    }
    const [u] = await query(
      path === "/read"
        ? read
        : "SELECT id,name,rev FROM users JOIN sessions ON owner=id WHERE token=$1 AND expires>now()",
      [key],
    );
    if (!u) return reply(401);
    if (path === "/read")
      return reply(200, {
        ...u,
        ...(await query(readRecords, [String(u.id)]))[0],
        media: await query(listMedia, [String(u.id)]),
        home: (await query(readHome, [String(u.id)]))[0] ?? null,
        model: !!(LOCAL_MODEL_URL && LOCAL_MODEL),
        demo,
      });
    if (path === "/classify" && LOCAL_MODEL_URL && LOCAL_MODEL) {
      const r = await fetch(LOCAL_MODEL_URL + "/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          model: LOCAL_MODEL,
          max_tokens: 12,
          messages: [
            {
              role: "system",
              content:
                "Reply with one category only: Inbox, Planner, Learn, Career, Health, Create, Life.",
            },
            { role: "user", content: String(b.text).slice(0, 500) },
          ],
        }),
      });
      if (!r.ok) return reply(503);
      return reply(200, {
        category: (await r.json()).choices[0].message.content.trim(),
      });
    }
    if (path === "/home" || path === "/share" || path === "/tick")
      return reply(...(await household(query, path, String(u.id), b)));
    if (path === "/save") {
      if (!validMutation(b)) return reply(400);
      const { changes } = b as { changes?: unknown };
      const args = [JSON.stringify(b.data), String(u.id), String(b.rev)];
      if (changes !== undefined) {
        if (!validChanges(changes)) return reply(400);
        // A plan may belong to a block saved with it.
        const saving = new Set(b.data.items.map((i) => i.id));
        const refs = refsOf(changes).filter(
          (r) => r.kind !== "entry" || !saving.has(r.id),
        );
        if (
          refs.length &&
          (await query(missingRefs, [JSON.stringify(refs), args[1]])).length
        )
          return reply(400);
        args.push(JSON.stringify(changes));
      }
      const [updated] = await query(changes ? writeBoth : write, args);
      return updated ? reply(200, updated) : reply(409);
    }
    if (path === "/track") {
      if (!Number.isSafeInteger(b.rev) || !validChanges(b.changes))
        return reply(400);
      const refs = refsOf(b.changes);
      if (
        refs.length &&
        (await query(missingRefs, [JSON.stringify(refs), String(u.id)])).length
      )
        return reply(400);
      const [updated] = await query(writeRecords, [
        JSON.stringify(b.changes),
        String(u.id),
        String(b.rev),
      ]);
      return updated ? reply(200, updated) : reply(409);
    }
    if (path === "/import") {
      if (!Number.isSafeInteger(b.rev) || !Array.isArray(b.jobs))
        return reply(400);
      if (!b.jobs.length || b.jobs.length > 500) return reply(400);
      const rows = previewJobs(b.jobs, []);
      if (rows.some((row) => row.state === "Invalid")) return reply(400);
      const [updated] = await query(importRecords, [
        JSON.stringify(
          rows
            .filter((row) => row.state === "New")
            .map(({ body }) => ({ id: randomUUID(), body })),
        ),
        String(u.id),
        String(b.rev),
      ]);
      return updated ? reply(200, updated) : reply(409);
    }
    return reply(400);
  } catch (e: any) {
    if (res.headersSent) return res.destroy();
    // The job, plan or link is already saved, or the parent record does not exist.
    if (e?.code === "23505") return reply(422);
    if (e?.code === "23503") return reply(400);
    return reply(500);
  }
});
const port = demo ? Number(new URL(ORIGIN).port || 3000) : 3000;
server.listen(port, demo ? "127.0.0.1" : "0.0.0.0", () =>
  console.log("Ready on", port),
);
