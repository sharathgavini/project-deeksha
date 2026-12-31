// Built-in OAuth 2.1 authorization server for /mcp planning access only.
// Reuses access_keys (scopes=["planning"]) so existing grants, draft review,
// owner approval, undo and revocation apply identically.
import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { keyDigest } from "./access.ts";
import type { Query } from "../db/database.ts";
import { readBody, reply } from "../http.ts";
import { sessionOf, signedIn } from "./accounts.ts";

export const oauthSchema = [
  "CREATE TABLE IF NOT EXISTS oauth_clients(id text PRIMARY KEY, name text NOT NULL, redirects jsonb NOT NULL, created timestamptz NOT NULL DEFAULT now())",
  "CREATE TABLE IF NOT EXISTS oauth_codes(digest text PRIMARY KEY, client_id text NOT NULL REFERENCES oauth_clients(id) ON DELETE CASCADE, owner int NOT NULL REFERENCES users(id) ON DELETE CASCADE, grant_id uuid NOT NULL REFERENCES access_keys(id) ON DELETE CASCADE, redirect_uri text NOT NULL, challenge text NOT NULL, expires timestamptz NOT NULL)",
  "CREATE TABLE IF NOT EXISTS oauth_tokens(digest text PRIMARY KEY, kind text NOT NULL CHECK (kind IN ('access','refresh')), client_id text NOT NULL REFERENCES oauth_clients(id) ON DELETE CASCADE, grant_id uuid NOT NULL REFERENCES access_keys(id) ON DELETE CASCADE, owner int NOT NULL REFERENCES users(id) ON DELETE CASCADE, family uuid NOT NULL, expires timestamptz NOT NULL, revoked timestamptz)",
  "CREATE INDEX IF NOT EXISTS oauth_tokens_grant ON oauth_tokens(grant_id)",
  "CREATE INDEX IF NOT EXISTS oauth_tokens_family ON oauth_tokens(family)",
];

const ACCESS_TTL_SEC = 900; // 15 minutes
const CODE_TTL_SEC = 300; // 5 minutes
const MAX_CLIENTS = 200;
const WINDOW_MS = 60_000;
const attempts = new Map<string, number[]>();

// Lightweight sliding-window limiter for public OAuth endpoints.
export function resetOAuthLimits() {
  attempts.clear();
}
function allowAttempt(key: string, limit: number) {
  const now = Date.now();
  const kept = (attempts.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (kept.length >= limit) {
    attempts.set(key, kept);
    return false;
  }
  kept.push(now);
  attempts.set(key, kept);
  if (attempts.size > 1000) {
    for (const [k, v] of attempts)
      if (!v.length || now - v[v.length - 1] >= WINDOW_MS) attempts.delete(k);
  }
  return true;
}
const clientKey = (req: IncomingMessage) =>
  String(req.socket.remoteAddress ?? "unknown");

const EXACT_REDIRECTS = new Set([
  "https://claude.ai/api/mcp/auth_callback",
  "https://claude.com/api/mcp/auth_callback",
  "https://chatgpt.com/connector_platform_oauth_redirect",
]);
const CHATGPT_DYNAMIC_REDIRECT =
  /^https:\/\/chatgpt\.com\/connector\/oauth\/[A-Za-z0-9_-]{8,128}$/;

export function allowedRedirect(uri: unknown): uri is string {
  if (typeof uri !== "string" || uri.length > 256) return false;
  if (EXACT_REDIRECTS.has(uri)) return true;
  return CHATGPT_DYNAMIC_REDIRECT.test(uri);
}

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const pkceChallenge = (verifier: string) =>
  createHash("sha256").update(verifier).digest("base64url");

const sameDigest = (a: string, b: string) => {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
};

const csrfFor = (
  session: string,
  clientId: string,
  redirectUri: string,
  challenge: string,
  state: string,
) =>
  createHash("sha256")
    .update(JSON.stringify([session, clientId, redirectUri, challenge, state]))
    .digest("base64url");

const readForm = (req: IncomingMessage): Promise<URLSearchParams | 413 | 415> =>
  new Promise((resolve) => {
    const type = req.headers["content-type"]?.split(";")[0]?.trim();
    if (type !== "application/x-www-form-urlencoded") return resolve(415);
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > 16384) {
        req.destroy();
        resolve(413);
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () =>
      resolve(new URLSearchParams(Buffer.concat(chunks).toString("utf8"))),
    );
    req.on("error", () => resolve(413));
  });

const CONSENT_STYLE = `<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:#0f0f10;color:#f3f1ec;font:16px/1.5 system-ui,-apple-system,sans-serif}
main{width:100%;max-width:420px;background:#19191b;border:1px solid #2d2d31;border-radius:16px;padding:24px;display:grid;gap:14px}
small{color:#f09a4e;letter-spacing:.08em;font-size:12px;font-weight:600}
h1{margin:0;font-size:24px;line-height:1.2}
p{margin:0;color:#b8b3aa}
strong{color:#f3f1ec}
form,.actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:6px}
button,a.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 14px;border-radius:12px;border:1px solid #3a3a40;background:transparent;color:#f3f1ec;font:600 15px/1.2 system-ui,sans-serif;text-decoration:none;cursor:pointer;white-space:nowrap}
button.primary,a.primary{background:#f09a4e;border-color:#f09a4e;color:#18120c}
</style>`;

const html = (
  res: ServerResponse,
  status: number,
  body: string,
  csp?: string,
  referrerPolicy = "no-referrer",
) => {
  res.setHeader(
    "Content-Security-Policy",
    csp ??
      "default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  );
  res.setHeader("Referrer-Policy", referrerPolicy);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.writeHead(status);
  res.end(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Deeksha Access</title>${CONSENT_STYLE}</head><body><main><small>DEEKSHA / ACCESS</small>${body}</main></body></html>`,
  );
};

const redirectWith = (
  res: ServerResponse,
  uri: string,
  params: Record<string, string>,
) => {
  const target = new URL(uri);
  for (const [k, v] of Object.entries(params)) target.searchParams.set(k, v);
  res.setHeader("Referrer-Policy", "no-referrer");
  res.writeHead(303, { Location: target.toString() });
  res.end();
};

const sendJson = (res: ServerResponse, status: number, value: unknown) => {
  res.setHeader("Content-Type", "application/json");
  res.writeHead(status);
  res.end(JSON.stringify(value));
};

const oauthError = (
  res: ServerResponse,
  status: number,
  error: string,
  description?: string,
) =>
  sendJson(res, status, {
    error,
    ...(description ? { error_description: description } : {}),
  });

function checkScope(raw: string | null) {
  if (!raw || !raw.trim()) return true;
  const parts = raw.trim().split(/\s+/);
  return parts.every((s) => s === "planning" || s === "offline_access");
}

function checkResource(raw: string | null, origin: string) {
  return !raw || raw === origin + "/mcp";
}

async function issuePair(
  query: Query,
  clientId: string,
  grantId: string,
  owner: number,
  family: string,
) {
  const accessToken = "dko_at_" + randomBytes(32).toString("base64url");
  const refreshToken = "dko_rt_" + randomBytes(32).toString("base64url");
  const [grant] = await query<{ expires: string }>(
    "SELECT expires FROM access_keys WHERE id=$1 AND expires>now()",
    [grantId],
  );
  if (!grant) return;
  const accessExp = new Date(Date.now() + ACCESS_TTL_SEC * 1000).toISOString();
  const grantExp = new Date(grant.expires).toISOString();
  const finalAccessExp = accessExp < grantExp ? accessExp : grantExp;
  await query(
    `INSERT INTO oauth_tokens(digest,kind,client_id,grant_id,owner,family,expires)
 VALUES ($1,'access',$3,$4,$5,$6,$7),($2,'refresh',$3,$4,$5,$6,$8)`,
    [
      keyDigest(accessToken),
      keyDigest(refreshToken),
      clientId,
      grantId,
      String(owner),
      family,
      finalAccessExp,
      grantExp,
    ],
  );
  const expiresIn = Math.max(
    1,
    Math.floor((Date.parse(finalAccessExp) - Date.now()) / 1000),
  );
  return {
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: expiresIn,
    refresh_token: refreshToken,
    scope: "planning",
  };
}

export async function verifyOAuthToken(query: Query, bearer: string) {
  if (!bearer.startsWith("dko_at_") || bearer.length > 200) return;
  const [row] = await query<{ grant_id: string }>(
    `SELECT t.grant_id FROM oauth_tokens t JOIN access_keys k ON k.id=t.grant_id
 WHERE t.digest=$1 AND t.kind='access' AND t.revoked IS NULL AND t.expires>now()
 AND k.expires>now() AND k.scopes='["planning"]'::jsonb`,
    [keyDigest(bearer)],
  );
  return row?.grant_id;
}

export function oauthMetadata(origin: string, issuer = origin) {
  return {
    resource: {
      resource: origin + "/mcp",
      authorization_servers: [issuer],
      scopes_supported: ["planning"],
      bearer_methods_supported: ["header"],
    },
    server: {
      issuer: origin,
      authorization_endpoint: origin + "/oauth/authorize",
      token_endpoint: origin + "/oauth/token",
      registration_endpoint: origin + "/oauth/register",
      revocation_endpoint: origin + "/oauth/revoke",
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      revocation_endpoint_auth_methods_supported: ["none"],
      scopes_supported: ["planning"],
      authorization_response_iss_parameter_supported: true,
    },
  };
}

type ClientRow = { id: string; name: string; redirects: string[] };

export async function handleOAuth(
  query: Query,
  req: IncomingMessage,
  res: ServerResponse,
  origin: string,
  path: string,
) {
  const pathname = path.split("?")[0];
  if (req.method === "POST" && pathname === "/oauth/register") {
    if (
      !allowAttempt("reg:all", 20) ||
      !allowAttempt(`reg:${clientKey(req)}`, 20)
    )
      return oauthError(res, 429, "temporarily_unavailable");
    if (
      req.headers["content-type"]?.split(";")[0]?.trim() !== "application/json"
    )
      return oauthError(res, 400, "invalid_client_metadata");
    const body = await readBody(req);
    if (typeof body === "number") return reply(res, [body]);
    const redirects = body.redirect_uris;
    if (
      !Array.isArray(redirects) ||
      !redirects.length ||
      redirects.length > 10 ||
      !redirects.every(allowedRedirect)
    )
      return oauthError(
        res,
        400,
        "invalid_redirect_uri",
        "Only official ChatGPT and Claude callback addresses are allowed",
      );
    const grants = body.grant_types ?? ["authorization_code", "refresh_token"];
    if (
      !Array.isArray(grants) ||
      !grants.length ||
      !grants.every((g) => g === "authorization_code" || g === "refresh_token")
    )
      return oauthError(res, 400, "invalid_client_metadata");
    const responses = body.response_types ?? ["code"];
    if (
      !Array.isArray(responses) ||
      !responses.length ||
      !responses.every((r) => r === "code")
    )
      return oauthError(res, 400, "invalid_client_metadata");
    if (
      body.token_endpoint_auth_method !== undefined &&
      body.token_endpoint_auth_method !== "none"
    )
      return oauthError(res, 400, "invalid_client_metadata");
    const name =
      typeof body.client_name === "string" && body.client_name.trim()
        ? body.client_name.trim().slice(0, 100)
        : "Assistant";
    await query(
      "DELETE FROM oauth_clients WHERE created < now() - interval '1 day' AND id NOT IN (SELECT client_id FROM oauth_tokens WHERE expires > now() AND revoked IS NULL)",
    );
    const [{ count }] = await query<{ count: number }>(
      "SELECT count(*)::int AS count FROM oauth_clients",
    );
    if (count >= MAX_CLIENTS)
      return oauthError(res, 429, "temporarily_unavailable");
    const id = randomUUID();
    const uniqueRedirects = [...new Set(redirects)];
    await query(
      "INSERT INTO oauth_clients(id,name,redirects) VALUES ($1,$2,$3::jsonb)",
      [id, name, JSON.stringify(uniqueRedirects)],
    );
    return sendJson(res, 201, {
      client_id: id,
      client_name: name,
      redirect_uris: uniqueRedirects,
      grant_types: grants,
      response_types: responses,
      token_endpoint_auth_method: "none",
      client_id_issued_at: Math.floor(Date.now() / 1000),
    });
  }

  if (pathname === "/oauth/authorize" && req.method === "GET") {
    const q = new URLSearchParams(path.includes("?") ? path.split("?")[1] : "");
    const responseType = q.get("response_type");
    const clientId = q.get("client_id") ?? "";
    const redirectUri = q.get("redirect_uri") ?? "";
    const challenge = q.get("code_challenge") ?? "";
    const method = q.get("code_challenge_method");
    const state = q.get("state") ?? "";
    const scope = q.get("scope");
    const resource = q.get("resource");
    if (!allowedRedirect(redirectUri))
      return html(
        res,
        400,
        "<h1>Invalid callback</h1><p>Only official ChatGPT and Claude callback addresses are accepted.</p>",
      );
    const [client] = await query<ClientRow>(
      "SELECT id,name,redirects FROM oauth_clients WHERE id=$1",
      [clientId],
    );
    if (!client || !client.redirects.includes(redirectUri))
      return html(
        res,
        400,
        "<h1>Unknown app</h1><p>Register the app again and try connecting.</p>",
      );
    if (
      responseType !== "code" ||
      method !== "S256" ||
      !/^[A-Za-z0-9_-]{43,128}$/.test(challenge)
    )
      return redirectWith(res, redirectUri, {
        error: "invalid_request",
        ...(state ? { state } : {}),
        iss: origin,
      });
    if (!checkScope(scope))
      return redirectWith(res, redirectUri, {
        error: "invalid_scope",
        ...(state ? { state } : {}),
        iss: origin,
      });
    if (!checkResource(resource, origin))
      return redirectWith(res, redirectUri, {
        error: "invalid_target",
        ...(state ? { state } : {}),
        iss: origin,
      });
    const session = sessionOf(req);
    const owner = await signedIn(query, session);
    if (!owner || !session) {
      const safeParams = new URLSearchParams({
        response_type: "code",
        client_id: client.id,
        redirect_uri: redirectUri,
        code_challenge: challenge,
        code_challenge_method: "S256",
        ...(state ? { state } : {}),
        ...(scope ? { scope } : {}),
        ...(resource ? { resource } : {}),
        continue: "1",
      });
      const next = "/oauth/authorize?" + safeParams.toString();
      if (q.get("continue") !== "1")
        return html(
          res,
          200,
          `<h1>Connect ${escapeHtml(client.name)}</h1><p>Continue to Deeksha to review planning access.</p><p><a class="btn primary" href="${escapeHtml(next)}">Continue</a></p>`,
        );
      return html(
        res,
        401,
        `<h1>Sign in first</h1><p>Sign in to Deeksha to review planning access for <strong>${escapeHtml(client.name)}</strong>.</p><p><a class="btn primary" href="/?return=${encodeURIComponent(next)}">Sign in</a></p>`,
      );
    }
    const csrf = csrfFor(session, client.id, redirectUri, challenge, state);
    const host = new URL(redirectUri).host;
    return html(
      res,
      200,
      `<h1>Allow planning access?</h1>
<p><strong>${escapeHtml(client.name)}</strong> (${escapeHtml(host)}) wants to connect to Deeksha.</p>
<p>This grants <strong>planning access only</strong> for 30 days. It can read your schedule, goals, recovery, sleep, learning and nutrition summaries, and send drafts for your review. Nothing is saved until you approve it under More &gt; Access.</p>
<form method="post" action="/oauth/authorize">
<input type="hidden" name="client_id" value="${escapeHtml(client.id)}">
<input type="hidden" name="redirect_uri" value="${escapeHtml(redirectUri)}">
<input type="hidden" name="code_challenge" value="${escapeHtml(challenge)}">
<input type="hidden" name="state" value="${escapeHtml(state)}">
<input type="hidden" name="csrf" value="${escapeHtml(csrf)}">
<button class="primary" type="submit" name="decision" value="allow">Allow planning</button>
<button type="submit" name="decision" value="deny">Cancel</button>
</form>`,
      "default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://claude.ai https://claude.com https://chatgpt.com",
      "same-origin",
    );
  }

  if (pathname === "/oauth/authorize" && req.method === "POST") {
    if (req.headers.origin !== origin) return reply(res, [403]);
    const session = sessionOf(req);
    const owner = await signedIn(query, session);
    if (!owner || !session) return reply(res, [401]);
    const form = await readForm(req);
    if (form === 415) return reply(res, [400]);
    if (form === 413) return reply(res, [413]);
    const clientId = form.get("client_id") ?? "";
    const redirectUri = form.get("redirect_uri") ?? "";
    const challenge = form.get("code_challenge") ?? "";
    const state = form.get("state") ?? "";
    const csrf = form.get("csrf") ?? "";
    const decision = form.get("decision");
    if (
      !allowedRedirect(redirectUri) ||
      !/^[A-Za-z0-9_-]{43,128}$/.test(challenge) ||
      !sameDigest(
        csrf,
        csrfFor(session, clientId, redirectUri, challenge, state),
      )
    )
      return reply(res, [403]);
    const [client] = await query<ClientRow>(
      "SELECT id,name,redirects FROM oauth_clients WHERE id=$1",
      [clientId],
    );
    if (!client || !client.redirects.includes(redirectUri))
      return reply(res, [400]);
    if (decision !== "allow")
      return redirectWith(res, redirectUri, {
        error: "access_denied",
        ...(state ? { state } : {}),
        iss: origin,
      });
    await query("DELETE FROM access_keys WHERE expires<=now()");
    const grantId = randomUUID();
    const added = await query(
      `INSERT INTO access_keys(id,owner,digest,scopes,expires)
 SELECT $1,$2,$3,'["planning"]'::jsonb,now()+'30 days'::interval
 WHERE (SELECT count(*) FROM access_keys WHERE owner=$2)<20 RETURNING id`,
      [grantId, owner, keyDigest("oauth:" + randomBytes(32).toString("hex"))],
    );
    if (!added.length)
      return redirectWith(res, redirectUri, {
        error: "server_error",
        ...(state ? { state } : {}),
        iss: origin,
      });
    const code = "dko_c_" + randomBytes(32).toString("base64url");
    await query(
      `INSERT INTO oauth_codes(digest,client_id,owner,grant_id,redirect_uri,challenge,expires)
 VALUES ($1,$2,$3,$4,$5,$6,now()+$7::interval)`,
      [
        keyDigest(code),
        client.id,
        owner,
        grantId,
        redirectUri,
        challenge,
        `${CODE_TTL_SEC} seconds`,
      ],
    );
    return redirectWith(res, redirectUri, {
      code,
      ...(state ? { state } : {}),
      iss: origin,
    });
  }

  if (pathname === "/oauth/token" && req.method === "POST") {
    if (
      !allowAttempt("tok:all", 60) ||
      !allowAttempt(`tok:${clientKey(req)}`, 60)
    )
      return oauthError(res, 429, "temporarily_unavailable");
    const form = await readForm(req);
    if (form === 415) return oauthError(res, 400, "invalid_request");
    if (form === 413) return reply(res, [413]);
    const grantType = form.get("grant_type");
    const clientId = form.get("client_id") ?? "";
    if (!clientId) return oauthError(res, 400, "invalid_request");
    if (grantType === "authorization_code") {
      const code = form.get("code") ?? "";
      const redirectUri = form.get("redirect_uri") ?? "";
      const verifier = form.get("code_verifier") ?? "";
      if (!code || !redirectUri || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier))
        return oauthError(res, 400, "invalid_request");
      const [row] = await query<{
        client_id: string;
        owner: number;
        grant_id: string;
        redirect_uri: string;
        challenge: string;
      }>(
        "DELETE FROM oauth_codes WHERE digest=$1 AND expires>now() RETURNING client_id,owner,grant_id,redirect_uri,challenge",
        [keyDigest(code)],
      );
      if (
        !row ||
        row.client_id !== clientId ||
        row.redirect_uri !== redirectUri ||
        !sameDigest(pkceChallenge(verifier), row.challenge)
      )
        return oauthError(res, 400, "invalid_grant");
      const pair = await issuePair(
        query,
        row.client_id,
        row.grant_id,
        row.owner,
        randomUUID(),
      );
      return pair
        ? reply(res, [200, pair])
        : oauthError(res, 400, "invalid_grant");
    }
    if (grantType === "refresh_token") {
      const refresh = form.get("refresh_token") ?? "";
      if (!refresh.startsWith("dko_rt_"))
        return oauthError(res, 400, "invalid_grant");
      const [row] = await query<{
        digest: string;
        client_id: string;
        grant_id: string;
        owner: number;
        family: string;
        revoked: string | null;
      }>(
        `SELECT t.digest,t.client_id,t.grant_id,t.owner,t.family,t.revoked
 FROM oauth_tokens t JOIN access_keys k ON k.id=t.grant_id
 WHERE t.digest=$1 AND t.kind='refresh' AND t.expires>now() AND k.expires>now() AND k.scopes='["planning"]'::jsonb`,
        [keyDigest(refresh)],
      );
      if (!row || row.client_id !== clientId)
        return oauthError(res, 400, "invalid_grant");
      if (row.revoked) {
        await query(
          "UPDATE oauth_tokens SET revoked=now() WHERE family=$1 AND revoked IS NULL",
          [row.family],
        );
        return oauthError(res, 400, "invalid_grant");
      }
      const [claimed] = await query<{ digest: string }>(
        "UPDATE oauth_tokens SET revoked=now() WHERE digest=$1 AND revoked IS NULL RETURNING digest",
        [row.digest],
      );
      if (!claimed) {
        await query(
          "UPDATE oauth_tokens SET revoked=now() WHERE family=$1 AND revoked IS NULL",
          [row.family],
        );
        return oauthError(res, 400, "invalid_grant");
      }
      const pair = await issuePair(
        query,
        row.client_id,
        row.grant_id,
        row.owner,
        row.family,
      );
      return pair
        ? reply(res, [200, pair])
        : oauthError(res, 400, "invalid_grant");
    }
    return oauthError(res, 400, "unsupported_grant_type");
  }

  if (pathname === "/oauth/revoke" && req.method === "POST") {
    const form = await readForm(req);
    if (form === 415) return reply(res, [400]);
    if (form === 413) return reply(res, [413]);
    const token = form.get("token") ?? "";
    const clientId = form.get("client_id");
    if (token.startsWith("dko_at_") || token.startsWith("dko_rt_")) {
      const [row] = await query<{
        kind: string;
        family: string;
        client_id: string;
      }>("SELECT kind,family,client_id FROM oauth_tokens WHERE digest=$1", [
        keyDigest(token),
      ]);
      if (row && (!clientId || row.client_id === clientId)) {
        if (row.kind === "refresh")
          await query(
            "UPDATE oauth_tokens SET revoked=now() WHERE family=$1 AND revoked IS NULL",
            [row.family],
          );
        else
          await query(
            "UPDATE oauth_tokens SET revoked=now() WHERE digest=$1 AND revoked IS NULL",
            [keyDigest(token)],
          );
      }
    }
    return reply(res, [200, {}]);
  }

  return reply(res, [404]);
}
