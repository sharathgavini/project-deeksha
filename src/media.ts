import { createHash, randomUUID } from "node:crypto";
import { maxUploadBytes } from "./contracts/limits.ts";

// Uploaded demonstrations live in the database, so they stay outside the web
// root, follow the account and are covered by the same backup as the records.
export const mediaSchema = [
  "CREATE TABLE IF NOT EXISTS media(owner int REFERENCES users(id), id text, digest text NOT NULL, name text NOT NULL, type text NOT NULL, size int NOT NULL, bytes bytea NOT NULL, created timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner,id), UNIQUE(owner,digest))",
  // Uncompressed, so a part can be read without loading the whole file.
  "ALTER TABLE media ALTER COLUMN bytes SET STORAGE EXTERNAL",
];
export const limits = {
  size: maxUploadBytes,
  seconds: 15,
  account: 100 * 1024 * 1024,
};
export const listMedia =
  "SELECT id,name,type FROM media WHERE owner=$1 ORDER BY created,id";
export const findMedia =
  "SELECT m.type,m.size FROM media m JOIN sessions s ON s.owner=m.owner WHERE s.token=$1 AND s.expires>now() AND m.id=$2";
export const readPart =
  "SELECT substring(m.bytes FROM $3::int FOR $4::int) AS part FROM media m JOIN sessions s ON s.owner=m.owner WHERE s.token=$1 AND m.id=$2";
// The same file is kept once. Nothing is stored past the account's limit.
export const addMedia = `WITH kept AS (
 INSERT INTO media(owner,id,digest,name,type,size,bytes)
 SELECT $1::int,$2,$3,$4,$5,$6::int,$7::bytea
 WHERE (SELECT COALESCE(sum(size),0) FROM media WHERE owner=$1::int)+$6::int<=${limits.account}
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

const text = (b: Buffer, at: number, length: number) =>
  b.toString("latin1", at, at + length);
type Timing = { frames: number; seconds: number };

function gif(b: Buffer): Timing {
  let at = 13,
    frames = 0,
    ms = 0;
  const table = (flags: number) => (flags & 128 ? 3 << ((flags & 7) + 1) : 0);
  const skipBlocks = () => {
    for (let n = b.readUInt8(at++); n; n = b.readUInt8(at++)) at += n;
  };
  at += table(b.readUInt8(10));
  for (;;) {
    const kind = b.readUInt8(at++);
    if (kind === 0x3b) return { frames, seconds: ms / 1000 };
    if (kind === 0x21) {
      if (b.readUInt8(at++) === 0xf9) {
        const delay = b.readUInt16LE(at + 2) * 10;
        // Browsers slow down frames this short.
        ms += delay < 20 ? 100 : delay;
      }
    } else if (kind === 0x2c) {
      frames++;
      at += 9 + table(b.readUInt8(at + 8)) + 1;
    } else throw Error("Unknown block");
    skipBlocks();
  }
}
function webp(b: Buffer): Timing {
  let frames = 0,
    ms = 0;
  for (let at = 12; at + 8 <= b.length;) {
    const size = b.readUInt32LE(at + 4);
    if (at + 8 + size > b.length) throw Error("Cut short");
    if (text(b, at, 4) === "ANMF") {
      frames++;
      ms += b.readUIntLE(at + 20, 3);
    }
    at += 8 + size + (size % 2);
  }
  return { frames, seconds: ms / 1000 };
}
function* boxes(b: Buffer, from: number, to: number) {
  for (let at = from; at + 8 <= to;) {
    let size = b.readUInt32BE(at),
      head = 8;
    if (size === 1) {
      size = Number(b.readBigUInt64BE(at + 8));
      head = 16;
    } else if (size === 0) size = to - at;
    if (size < head || at + size > to) throw Error("Cut short");
    yield { type: text(b, at + 4, 4), from: at + head, to: at + size };
    at += size;
  }
}
function mp4(b: Buffer): Timing {
  let seconds = 0,
    frames = 0;
  const walk = (from: number, to: number) => {
    for (const box of boxes(b, from, to)) {
      if (["moov", "trak", "mdia"].includes(box.type)) walk(box.from, box.to);
      else if (box.type === "mvhd") {
        const long = b.readUInt8(box.from) === 1;
        const scale = b.readUInt32BE(box.from + (long ? 20 : 12));
        const length = long
          ? Number(b.readBigUInt64BE(box.from + 24))
          : b.readUInt32BE(box.from + 16);
        seconds = length / scale;
      } else if (box.type === "hdlr" && text(b, box.from + 8, 4) === "vide")
        frames = 2;
    }
  };
  walk(0, b.length);
  return { frames, seconds };
}
function webm(b: Buffer): Timing {
  let scale = 1e6,
    length = 0,
    frames = 0,
    type = "";
  const number = (at: number, size: number) =>
    size ? b.readUIntBE(at, size) : 0;
  const walk = (from: number, to: number) => {
    for (let at = from; at < to;) {
      const width = Math.clz32(b.readUInt8(at)) - 23;
      const id = b.readUIntBE(at, width);
      at += width;
      const lead = b.readUInt8(at),
        wide = Math.clz32(lead) - 23;
      let size = lead & (0xff >> wide),
        unknown = size === 0xff >> wide;
      for (let i = 1; i < wide; i++) {
        const next = b.readUInt8(at + i);
        size = size * 256 + next;
        unknown &&= next === 0xff;
      }
      at += wide;
      const end = unknown ? to : at + size;
      if (end > to) throw Error("Cut short");
      // Header, segment, info, tracks and track.
      if ([0x1a45dfa3, 0x18538067, 0x1549a966, 0x1654ae6b, 0xae].includes(id))
        walk(at, end);
      else if (id === 0x4282) type = text(b, at, size);
      else if (id === 0x2ad7b1) scale = number(at, size);
      else if (id === 0x4489)
        length = size === 8 ? b.readDoubleBE(at) : b.readFloatBE(at);
      else if (id === 0x83 && number(at, size) === 1) frames = 2;
      at = end;
    }
  };
  walk(0, b.length);
  if (type !== "webm") throw Error("Not WebM");
  return { frames, seconds: (length * scale) / 1e9 };
}
// Goes by the content. The name and type a browser sends are not trusted.
export function inspect(b: Buffer): { type: string } | { error: string } {
  const [type, read] = /^GIF8[79]a/.test(text(b, 0, 6))
    ? (["image/gif", gif] as const)
    : text(b, 0, 4) === "RIFF" && text(b, 8, 4) === "WEBP"
      ? (["image/webp", webp] as const)
      : text(b, 4, 4) === "ftyp" && text(b, 8, 4) !== "qt  "
        ? (["video/mp4", mp4] as const)
        : text(b, 0, 4) === "\x1aE\xdf\xa3"
          ? (["video/webm", webm] as const)
          : [];
  if (!type) return { error: "Choose a GIF, animated WebP, MP4 or WebM file." };
  try {
    const { frames, seconds } = read(b);
    if (frames < 2) return { error: "This file has no movement in it." };
    if (!(seconds > 0) || !Number.isFinite(seconds))
      return { error: "This file does not say how long it is." };
    if (seconds > limits.seconds)
      return { error: `Keep it to ${limits.seconds} seconds or less.` };
    return { type };
  } catch {
    return { error: "This file is damaged or incomplete." };
  }
}
