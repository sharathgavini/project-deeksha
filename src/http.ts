import type { IncomingMessage, ServerResponse } from "node:http";
import type { Api } from "./contracts/api.ts";
import { plain } from "./contracts/checks.ts";

// A status and what to send with it. Some refusals say why.
export type Answer<Body = unknown> =
  [status: 200, body: Body] | [status: Refusal, body?: { error: string }];
export type Refusal =
  400 | 401 | 403 | 404 | 409 | 413 | 416 | 422 | 429 | 500 | 503;
// The body of a request before anything has checked it.
export type Input = Record<string, unknown>;
// What a signed-in person can ask for. The owner always comes from the session.
export type Routes<Name extends keyof Api> = {
  [N in Name]: (
    owner: string,
    input: Input,
  ) => Promise<Answer<Api[N]["response"]>>;
};

export function reply(res: ServerResponse, [status, body = {}]: Answer) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

// Waits until a slow reader has taken what was written, or has gone. One that
// takes nothing for `limitMs` is cut off.
export const drained = (res: ServerResponse, limitMs?: number) =>
  new Promise<void>((next) => {
    if (res.destroyed) return next();
    const go = () => {
      clearTimeout(limit);
      res.off("drain", go).off("close", go);
      next();
    };
    const limit =
      limitMs === undefined
        ? undefined
        : setTimeout(() => res.destroy(), limitMs);
    res.on("drain", go).on("close", go);
  });

const maxBodyLength = 2000000;
// The status says why a body was refused. Anything but an object has no fields,
// so each route refuses it for what is missing.
export async function readBody(req: IncomingMessage): Promise<Input | Refusal> {
  let raw = "";
  req.setEncoding("utf8");
  for await (const part of req) {
    raw += part;
    if (raw.length > maxBodyLength) return 413;
  }
  try {
    const body: unknown = JSON.parse(raw);
    return plain(body) ? body : {};
  } catch {
    return 400;
  }
}
// The bytes of a file, or null when there are too many.
export async function readFileBody(req: IncomingMessage, most: number) {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    // A browser reads the answer only once it has sent the file, so the rest
    // is read and dropped, within reason.
    if (size <= most) parts.push(part);
    else if (size > most * 4) break;
    else parts.length = 0;
  }
  return size > most ? null : Buffer.concat(parts);
}
