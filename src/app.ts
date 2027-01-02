import type {
  IncomingMessage,
  RequestListener,
  ServerResponse,
} from "node:http";
import { readFile } from "node:fs/promises";
import { readAccount, readRequest } from "./planning/account.ts";
import { accountRoutes, sessionOf, signedIn } from "./auth/accounts.ts";
import type { Config } from "./config.ts";
import type { Account, Revision } from "./contracts/api.ts";
import type { Media } from "./contracts/media.ts";
import type { Database } from "./db/database.ts";
import { restoreRoute } from "./archive/restore.ts";
import { exportRoute } from "./archive/export.ts";
import { historyRoutes } from "./planning/history.ts";
import { homeOf, householdRoutes } from "./household/household.ts";
import {
  readBody,
  reply,
  type Answer,
  type Input,
  type Refusal,
  type Routes,
} from "./http.ts";
import { codeOf, logFailure } from "./log.ts";
import { listMedia, sendMedia, uploads } from "./media/media.ts";
import { photoUploads, sendPhoto } from "./media/photos.ts";
import { recordRoutes } from "./planning/records.ts";
import { calendarRoute } from "./planning/calendar.ts";
import { dailyNoteRoute } from "./planning/dailyNote.ts";
import { purgeRoute } from "./planning/purge.ts";
import { garminCyclingRoute, garminRoute } from "./health/garmin.ts";
import { accessRoute } from "./auth/access.ts";
import { mcp } from "./mcp/mcp.ts";
import { handleOAuth, oauthMetadata, verifyOAuthToken } from "./auth/oauth.ts";
import { planningAuth } from "./auth/planningAuth.ts";
import { suggestArea } from "./planning/suggest.ts";

const contentTypes: Record<string, string> = {
  js: "text/javascript",
  css: "text/css",
  webp: "image/webp",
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
  if (page)
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
  else res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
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
  url.replace(/\?.*|(?<=^\/(media|photo)\/).*/, "").slice(0, 60);

// Handles every request. It keeps no state outside itself, so a test can make
// one with a database of its own.
export function createApp(
  query: Database,
  {
    origin,
    invitation,
    demo,
    model,
    today,
    adminId,
    google,
    provider,
  }: Pick<Config, "origin" | "invitation" | "demo" | "model"> & {
    // Another day than the one of the clock, for tests.
    adminId?: string;
    provider?: Config["provider"];
    google?: { id: string; secret: string };
    today?: () => string;
  },
): RequestListener {
  const accounts = accountRoutes(query, invitation, !!adminId && !demo);
  const externalVerify = provider && planningAuth(provider, origin);
  const verifyPlanning = async (token: string) =>
    token.startsWith("dko_at_")
      ? verifyOAuthToken(query, token)
      : externalVerify?.(token);
  const upload = uploads(query);
  const uploadPhoto = photoUploads(query);
  const has = <T extends object>(
    list: T,
    name: string,
  ): name is string & keyof T => Object.hasOwn(list, name);

  // The rows and their revision come first, for the reason at `readAccount`. A
  // later page holds rows only.
  const read = async (
    owner: string,
    input: Input,
  ): Promise<Answer<Account>> => {
    const request = readRequest(input);
    if (!request) return [400];
    const rows = await readAccount(query, owner, request);
    const [{ name }] = await query<{ name: string }>(
      "SELECT name FROM users WHERE id=$1::int",
      [owner],
    );
    const media = request.cursor ? [] : await query<Media>(listMedia, [owner]);
    const home = await homeOf(query, owner);
    return [
      200,
      { id: Number(owner), name, ...rows, media, home, model: !!model, demo },
    ];
  };

  const sendExport = exportRoute(query);
  const routes: Routes<
    | "read"
    | "revision"
    | "history"
    | "save"
    | "track"
    | "import"
    | "restore"
    | "home"
    | "share"
    | "tick"
    | "purge"
    | "garmin"
    | "garminCycling"
    | "access"
    | "dailyNote"
    | "calendar"
    | "classify"
  > = {
    read,
    revision: async (owner) => [
      200,
      (
        await query<Revision>("SELECT rev FROM users WHERE id=$1::int", [owner])
      )[0],
    ],
    ...historyRoutes(query),
    ...recordRoutes(query),
    restore: restoreRoute(query),
    ...householdRoutes(query, today),
    calendar: calendarRoute(query, origin, google),
    purge: purgeRoute(query),
    dailyNote: dailyNoteRoute(query),
    garmin: garminRoute(query),
    garminCycling: garminCyclingRoute(query),
    access: accessRoute(query, adminId ?? (demo ? "1" : undefined)),
    classify: async (_, { text }) => (model ? suggestArea(model, text) : [400]),
  };
  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const path = req.url || "/";
    if (
      req.method === "GET" &&
      (path === "/" ||
        path.startsWith("/?return=") ||
        /^\/assets\/[\w.-]+\.(js|css|webp)$/.test(path))
    )
      return sendAsset(res, path.startsWith("/?return=") ? "/" : path);
    const file = path.match(/^\/media\/([a-f0-9-]{36})$/)?.[1];
    if (req.method === "GET" && file)
      return sendMedia(query, req, res, sessionOf(req), file);
    const photo = path.match(/^\/photo\/([a-f0-9-]{36})(\/small)?$/);
    if (req.method === "GET" && photo)
      return sendPhoto(query, res, sessionOf(req), photo[1], !!photo[2]);
    const archive =
      path.startsWith("/export?account=") && path.endsWith("&archive=1");
    const account = (archive ? path.slice(0, -10) : path).match(
      /^\/export\?account=([1-9]\d*)$/,
    )?.[1];
    if (req.method === "GET" && account)
      return sendExport(req, res, account, archive);
    // Send OAuth responses into a fragment before the app loads. Redemption
    // needs the initiating owner's authenticated POST and single-use state.
    if (req.method === "GET" && path.startsWith("/google-return?")) {
      const params = new URLSearchParams(path.slice(path.indexOf("?") + 1));
      const code = params.get("code"),
        state = params.get("state");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.writeHead(303, {
        Location:
          code && state
            ? "/#google=" + new URLSearchParams({ code, state })
            : "/#google=cancel",
      });
      return res.end();
    }
    if (
      req.method === "GET" &&
      (path === "/.well-known/oauth-protected-resource/mcp" ||
        path === "/.well-known/oauth-protected-resource")
    )
      return reply(res, [
        200,
        oauthMetadata(origin, provider?.issuer ?? origin).resource,
      ]);
    if (
      req.method === "GET" &&
      path === "/.well-known/oauth-authorization-server"
    )
      return reply(res, [200, oauthMetadata(origin).server]);
    if (
      path === "/oauth/register" ||
      path === "/oauth/token" ||
      path === "/oauth/revoke" ||
      path.split("?")[0] === "/oauth/authorize"
    )
      return handleOAuth(query, req, res, origin, path);
    if (path === "/mcp")
      return mcp(query, req, res, origin, verifyPlanning, today);
    // Only the app itself can send anything, whatever cookie comes along.
    if (req.method !== "POST" || req.headers.origin !== origin)
      return reply(res, [403]);
    const session = sessionOf(req);
    // A page names the account it shows. Another one may have signed in since in
    // the same browser, and nothing of the first may be saved there.
    const shown = req.headers["x-account"];
    const isOther = (owner?: string) => !!shown && shown !== owner;
    const take = path.startsWith("/media?")
      ? upload
      : path.startsWith("/photo?") && uploadPhoto;
    if (take) {
      if (shown && isOther(await signedIn(query, session)))
        return reply(res, [401]);
      return reply(res, await take(req, session));
    }
    if (req.headers["content-type"] !== "application/json")
      return reply(res, [403]);
    const input = await readBody(req);
    if (typeof input === "number") return reply(res, [input]);
    const name = path.slice(1);
    if (has(accounts, name)) {
      const { answer, cookie } = await accounts[name](
        input,
        session,
        req.socket.remoteAddress ?? "unknown",
      );
      if (cookie !== undefined)
        res.setHeader(
          "Set-Cookie",
          `deeksha=${cookie}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${cookie ? 604800 : 0}${demo ? "" : "; Secure"}`,
        );
      return reply(res, answer);
    }
    const owner = await signedIn(query, session);
    if (!owner || isOther(owner)) return reply(res, [401]);
    if (name === "access") input.session = session;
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
