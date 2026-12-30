import { createHash, randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { signedIn } from "../auth/accounts.ts";
import { maxUploadBytes, type Media } from "../contracts/media.ts";
import type { Query } from "../db/database.ts";
import { drained, readFileBody, reply, type Answer } from "../http.ts";
import { inspect } from "./mediaInspect.ts";

// Uploaded demonstrations live in the database, so they stay outside the web
// root, follow the account and are covered by the same backup as the records.
export const mediaSchema = [
  "CREATE TABLE IF NOT EXISTS media(owner int REFERENCES users(id), id text, digest text NOT NULL, name text NOT NULL, type text NOT NULL, size int NOT NULL, bytes bytea NOT NULL, created timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner,id), UNIQUE(owner,digest))",
  // Uncompressed, so a part can be read without loading the whole file.
  "ALTER TABLE media ALTER COLUMN bytes SET STORAGE EXTERNAL",
];
const maxAccountBytes = 100 * 1024 * 1024;
export const listMedia =
  "SELECT id,name,type FROM media WHERE owner=$1 AND type<>'application/octet-stream' ORDER BY created,id";
const findMedia =
  "SELECT m.type,m.size FROM media m JOIN sessions s ON s.owner=m.owner WHERE s.token=$1 AND s.expires>now() AND m.id=$2";
const readPart =
  "SELECT substring(m.bytes FROM $3::int FOR $4::int) AS part FROM media m JOIN sessions s ON s.owner=m.owner WHERE s.token=$1 AND m.id=$2";
// The same file is kept once. Nothing is stored past the account's limit.
export const addMedia = `WITH kept AS (
 INSERT INTO media(owner,id,digest,name,type,size,bytes)
 SELECT $1::int,$2,$3,$4,$5,$6::int,$7::bytea
 WHERE (SELECT COALESCE(sum(size),0) FROM media WHERE owner=$1::int)+$6::int<=${maxAccountBytes}
 ON CONFLICT(owner,digest) DO NOTHING RETURNING id,name,type
) SELECT * FROM kept UNION ALL SELECT id,name,type FROM media WHERE owner=$1::int AND digest=$3 LIMIT 1`;
export const mediaRow = (owner: string, name: string, bytes: Buffer) => [
  owner,
  randomUUID(),
  createHash("sha256").update(bytes).digest("hex"),
  // Shown as text only.
  name
    .replace(/[\p{Cc}\p{Cf}]/gu, "")
    .trim()
    .slice(0, 100) || "Upload",
];

const partBytes = 262144;
// The bytes that a Range header asks for, or null when it asks for none of them.
function rangeOf(header: string | undefined, size: number) {
  const all = { from: 0, to: size - 1, partial: false };
  const [, first, last] = header?.match(/^bytes=(\d*)-(\d*)$/) ?? [];
  if (!first && !last) return all;
  const from = first ? Number(first) : Math.max(0, size - Number(last));
  const to = first && last ? Math.min(all.to, Number(last)) : all.to;
  return from > to ? null : { from, to, partial: true };
}
// The same answer for a missing file and for someone else's.
export async function sendMedia(
  query: Query,
  req: IncomingMessage,
  res: ServerResponse,
  session: string,
  id: string,
) {
  const [found] = await query<{ type: string; size: number }>(findMedia, [
    session,
    id,
  ]);
  if (!found) return reply(res, [404]);
  const tag = `"${id}"`;
  res.setHeader("Cache-Control", "private, no-cache");
  res.setHeader("ETag", tag);
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
  if (req.headers["if-none-match"] === tag) {
    res.writeHead(304);
    return res.end();
  }
  // Safari plays video only from a server that answers ranges.
  const range = rangeOf(req.headers.range, found.size);
  if (!range) {
    res.setHeader("Content-Range", `bytes */${found.size}`);
    return reply(res, [416]);
  }
  const { from, to, partial } = range;
  if (partial) {
    res.statusCode = 206;
    res.setHeader("Content-Range", `bytes ${from}-${to}/${found.size}`);
  }
  res.setHeader("Accept-Ranges", "bytes");
  if (found.type === "application/octet-stream")
    res.setHeader("Content-Disposition", "attachment");
  res.setHeader("Content-Type", found.type);
  res.setHeader("Content-Length", to - from + 1);
  for (let at = from; at <= to && !res.destroyed; at += partBytes) {
    const [row] = await query<{ part: Uint8Array }>(readPart, [
      session,
      id,
      String(at + 1),
      String(Math.min(partBytes, to - at + 1)),
    ]);
    if (!row) return res.destroy();
    // A slow reader must not fill the memory with a whole file.
    if (!res.write(row.part)) await drained(res);
  }
  res.end();
}

export function attachment(
  bytes: Buffer,
): { type: string } | { error: string } {
  const signature = bytes.subarray(0, 8).toString("hex");
  if (
    signature.startsWith("255044462d") ||
    signature.startsWith("ffd8ff") ||
    signature === "89504e470d0a1a0a"
  )
    return { type: "application/octet-stream" } as const;
  return { error: "Choose a PDF, JPEG or PNG." } as const;
}

export function uploads(query: Query) {
  // Uploads are held in memory while they are checked, so take one at a time.
  let busy = false;
  const save = async (
    req: IncomingMessage,
    owner: string,
  ): Promise<Answer<Media>> => {
    const bytes = await readFileBody(req, maxUploadBytes);
    if (!bytes) return [413, { error: "Keep the file to 5 MB or less." }];
    const life =
      new URLSearchParams(req.url?.split("?")[1]).get("purpose") === "life";
    // Preserve originals and never render receipts as active documents.
    const checked = life ? attachment(bytes) : inspect(bytes);
    if ("error" in checked) return [400, checked];
    const name = new URLSearchParams(req.url?.split("?")[1]).get("name") ?? "";
    const [saved] = await query<Media>(addMedia, [
      ...mediaRow(owner, name, bytes),
      checked.type,
      String(bytes.length),
      bytes,
    ]);
    return saved
      ? [200, saved]
      : [400, { error: "Your uploads have reached 100 MB." }];
  };
  return async (
    req: IncomingMessage,
    session: string,
  ): Promise<Answer<Media>> => {
    if (req.headers["content-type"] !== "application/octet-stream")
      return [403];
    const owner = await signedIn(query, session);
    if (!owner) return [401];
    if (busy) return [429, { error: "Another upload is running. Try again." }];
    busy = true;
    try {
      return await save(req, owner);
    } finally {
      busy = false;
    }
  };
}
