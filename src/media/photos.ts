// Pictures of logged food. Only the person who logged it can ever open one, so
// a partner gets the same answer as for a picture that does not exist.
import type { IncomingMessage, ServerResponse } from "node:http";
import { signedIn } from "../auth/accounts.ts";
import {
  longestSide,
  longestSmallSide,
  maxPhotoBytes,
  maxSmallBytes,
  photoId,
} from "../contracts/photos.ts";
import type { Query } from "../db/database.ts";
import { readFileBody, reply, type Answer } from "../http.ts";
import { cleanJpeg } from "./jpeg.ts";

// In a table of its own, which the nightly dump leaves out and the photo backup
// holds. Nothing refers to it, so either one can be restored alone.
export const photoSchema = [
  "CREATE TABLE IF NOT EXISTS photos(owner int REFERENCES users(id), id text, size int NOT NULL, small bytea NOT NULL, bytes bytea NOT NULL, created timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner,id))",
  "CREATE INDEX IF NOT EXISTS records_photo ON records(owner,(body->>'day'),seq) WHERE kind='food' AND body->>'photo' IS NOT NULL",
];
const maxAccountBytes = 2 * 1024 ** 3;
const readPhoto = (column: "small" | "bytes") =>
  `SELECT p.${column} AS bytes FROM photos p JOIN sessions s ON s.owner=p.owner WHERE s.token=$1 AND s.expires>now() AND p.id=$2`;
// One that was sent before stays as it is.
const addPhoto = `INSERT INTO photos(owner,id,size,small,bytes)
SELECT $1::int,$2,$3::int,$4::bytea,$5::bytea
WHERE (SELECT COALESCE(sum(size),0) FROM photos WHERE owner=$1::int)+$3::int<=${maxAccountBytes}
ON CONFLICT DO NOTHING`;
const hasPhoto = "SELECT 1 FROM photos WHERE owner=$1::int AND id=$2";
// Sent for a log that was never saved.
const sweep = `DELETE FROM photos p WHERE p.owner=$1::int AND p.created<now()-interval '1 day'
AND NOT EXISTS(SELECT 1 FROM records r WHERE r.owner=$1::int AND r.kind='food' AND r.body->>'photo' IS NOT NULL AND r.body->>'photo'=p.id)`;

export async function sendPhoto(
  query: Query,
  res: ServerResponse,
  session: string,
  id: string,
  small: boolean,
) {
  const [found] = await query<{ bytes: Uint8Array }>(
    readPhoto(small ? "small" : "bytes"),
    [session, id],
  );
  if (!found) return reply(res, [404]);
  // `no-store` stands on every answer, so no copy stays behind on a device
  // after signing out.
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
  res.setHeader("Content-Type", "image/jpeg");
  res.setHeader("Content-Length", found.bytes.length);
  res.end(found.bytes);
}

export function photoUploads(query: Query) {
  // Each is held in memory while it is checked.
  let running = 0;
  const save = async (
    req: IncomingMessage,
    owner: string,
  ): Promise<Answer<{ id: string }>> => {
    const asked = new URLSearchParams(req.url?.split("?")[1]);
    const id = asked.get("id") ?? "";
    const split = Number(asked.get("small"));
    if (!photoId(id) || !Number.isInteger(split) || split < 1) return [400];
    // The small one stands first.
    const both = await readFileBody(req, maxPhotoBytes + maxSmallBytes);
    if (!both || split > maxSmallBytes || both.length - split > maxPhotoBytes)
      return [413, { error: "This photo is too large." }];
    const small = cleanJpeg(both.subarray(0, split));
    const large = cleanJpeg(both.subarray(split));
    if (
      !small ||
      !large ||
      Math.max(small.width, small.height) > longestSmallSide ||
      Math.max(large.width, large.height) > longestSide
    )
      return [400, { error: "This photo could not be read." }];
    await query(sweep, [owner]);
    await query(addPhoto, [
      owner,
      id,
      String(small.bytes.length + large.bytes.length),
      small.bytes,
      large.bytes,
    ]);
    return (await query(hasPhoto, [owner, id])).length
      ? [200, { id }]
      : [400, { error: "Your photos have reached 2 GB." }];
  };
  return async (
    req: IncomingMessage,
    session: string,
  ): Promise<Answer<{ id: string }>> => {
    if (req.headers["content-type"] !== "application/octet-stream")
      return [403];
    const owner = await signedIn(query, session);
    if (!owner) return [401];
    if (running >= 2)
      return [429, { error: "Another upload is running. Try again." }];
    running++;
    try {
      return await save(req, owner);
    } finally {
      running--;
    }
  };
}
