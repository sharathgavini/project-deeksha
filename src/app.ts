import type {
  IncomingMessage,
  RequestListener,
  ServerResponse,
} from "node:http";
import { readFile } from "node:fs/promises";
import { accountRoutes, sessionOf, signedIn } from "./accounts.ts";
import type { Config } from "./config.ts";
import type { Account } from "./contracts/api.ts";
import type { Home } from "./contracts/household.ts";
import type { Media } from "./contracts/media.ts";
import type { Rec } from "./contracts/records.ts";
import type { Query } from "./database.ts";
import { householdRoutes, readHome } from "./household.ts";
import {
  readBody,
  reply,
  type Answer,
  type Refusal,
  type Routes,
} from "./http.ts";
import { codeOf, logFailure } from "./log.ts";
import { listMedia, sendMedia, uploads } from "./media.ts";
import { read } from "./planner.ts";
import { readRecords, recordRoutes } from "./records.ts";
import { suggestArea } from "./suggest.ts";

const contentTypes: Record<string, string> = {
  js: "text/javascript",
  css: "text/css",
};
async function sendAsset(res: ServerResponse, path: string) {
  const page = path === "/";
  let file: Buffer;
  try {
    file = await readFile("web/dist" + (page ? "/index.html" : path));
  } catch (error) {
    // An asset of an earlier build. Without the page itself nothing works.
    if (page || codeOf(error) !== "ENOENT") throw error;
    return reply(res, [404]);
  }
  // The name of an asset changes with its content.
  if (!page)
    res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
  res.setHeader(
    "Content-Type",
    page ? "text/html" : contentTypes[path.split(".").at(-1)!],
  );
  res.end(file);
}
// What a failed statement means for the page. Anything else is a fault.
const statusOf: Record<string, Refusal> = {
  // The job, plan or link is already saved.
  "23505": 422,
  // The parent record does not exist.
  "23503": 400,
};

// Leaves out the file a person opened and anything after a question mark.
const placeOf = (url = "/") =>
  url.replace(/\?.*|(?<=^\/media\/).*/, "").slice(0, 60);

// Handles every request. It keeps no state outside itself, so a test can make
// one with a database of its own.
export function createApp(
  query: Query,
  {
    origin,
    invitation,
    demo,
    model,
  }: Pick<Config, "origin" | "invitation" | "demo" | "model">,
): RequestListener {
  const accounts = accountRoutes(query, invitation);
  const upload = uploads(query);
  // `/read` is apart, since it finds the account and its entries at once.
  const routes: Routes<
    "save" | "track" | "import" | "home" | "share" | "tick" | "classify"
  > = {
    ...recordRoutes(query),
    ...householdRoutes(query),
    classify: async (_, { text }) => (model ? suggestArea(model, text) : [400]),
  };
  const has = <T extends object>(
    list: T,
    name: string,
  ): name is string & keyof T => Object.hasOwn(list, name);

  // A change that lands between these statements leaves an older `rev` with
  // newer records, so the next save is refused and the page reads again. The
  // other way round, a page would believe it is up to date. `rev` comes first.
  const readAccount = async (session: string): Promise<Answer<Account>> => {
    const [account] = await query<
      Pick<Account, "id" | "name" | "rev" | "data">
    >(read, [session]);
    if (!account) return [401];
    const owner = [String(account.id)];
    const [{ records }] = await query<{ records: Rec[] }>(readRecords, owner);
    return [
      200,
      {
        ...account,
        records,
        media: await query<Media>(listMedia, owner),
        home: (await query<Home>(readHome, owner))[0] ?? null,
        model: !!model,
        demo,
      },
    ];
  };

  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const path = req.url || "/";
    if (
      req.method === "GET" &&
      (path === "/" || /^\/assets\/[\w.-]+\.(js|css)$/.test(path))
    )
      return sendAsset(res, path);
    const file = path.match(/^\/media\/([a-f0-9-]{36})$/)?.[1];
    if (req.method === "GET" && file)
      return sendMedia(query, req, res, sessionOf(req), file);
    // Only the app itself can send anything, whatever cookie comes along.
    if (req.method !== "POST" || req.headers.origin !== origin)
      return reply(res, [403]);
    const session = sessionOf(req);
    if (path.startsWith("/media?"))
      return reply(res, await upload(req, session));
    if (req.headers["content-type"] !== "application/json")
      return reply(res, [403]);
    const input = await readBody(req);
    if (typeof input === "number") return reply(res, [input]);
    const name = path.slice(1);
    if (has(accounts, name)) {
      const { answer, cookie } = await accounts[name](input, session);
      if (cookie !== undefined)
        res.setHeader(
          "Set-Cookie",
          `deeksha=${cookie}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${cookie ? 604800 : 0}${demo ? "" : "; Secure"}`,
        );
      return reply(res, answer);
    }
    if (name === "read") return reply(res, await readAccount(session));
    const owner = await signedIn(query, session);
    if (!owner) return reply(res, [401]);
    return reply(
      res,
      has(routes, name) ? await routes[name](owner, input) : [400],
    );
  };

  return async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    try {
      await handle(req, res);
    } catch (error) {
      const status = statusOf[codeOf(error) ?? ""] ?? 500;
      // A page that was closed while sending is not a fault.
      if (status === 500 && !(req.destroyed && !req.complete))
        logFailure(`${req.method} ${placeOf(req.url)} ${status}`, error);
      if (res.headersSent) res.destroy();
      else reply(res, [status]);
    }
  };
}
