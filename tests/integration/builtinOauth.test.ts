import { createHash, randomBytes } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { resetOAuthLimits } from "../../src/auth/oauth.ts";
import { startServer } from "../helpers/server.ts";

const s256 = (verifier: string) =>
  createHash("sha256").update(verifier).digest("base64url");

const extract = (html: string, name: string) =>
  html.match(new RegExp(`name="${name}" value="([^"]*)"`))?.[1] ?? "";

test("built-in OAuth discovery, PKCE, refresh rotation, disconnect and one-day plan", async (t) => {
  resetOAuthLimits();
  const s = await startServer();
  t.after(s.stop);
  const owner = await s.join("oauthowner");

  // 1. Discovery
  const prm = await (
    await fetch(s.origin + "/.well-known/oauth-protected-resource/mcp")
  ).json();
  assert.equal(prm.resource, s.origin + "/mcp");
  assert.deepEqual(prm.authorization_servers, [s.origin]);

  const asMeta = await (
    await fetch(s.origin + "/.well-known/oauth-authorization-server")
  ).json();
  assert.equal(asMeta.issuer, s.origin);
  assert.equal(asMeta.authorization_endpoint, s.origin + "/oauth/authorize");
  assert.deepEqual(asMeta.code_challenge_methods_supported, ["S256"]);
  assert.deepEqual(asMeta.scopes_supported, ["planning"]);

  // 2. Client registration: reject non-official callbacks, accept Claude & ChatGPT
  const badReg = await fetch(s.origin + "/oauth/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_name: "Evil",
      redirect_uris: ["https://evil.example/callback"],
    }),
  });
  assert.equal(badReg.status, 400);

  const claudeUri = "https://claude.ai/api/mcp/auth_callback";
  const gptUri = "https://chatgpt.com/connector_platform_oauth_redirect";
  const gptDynUri = "https://chatgpt.com/connector/oauth/abc12345_test";
  const regRes = await fetch(s.origin + "/oauth/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_name: "Claude Test",
      redirect_uris: [claudeUri, gptUri, gptDynUri],
    }),
  });
  assert.equal(regRes.status, 201);
  const client = await regRes.json();
  assert.ok(client.client_id);

  // 3. Consent screen requires sign-in and refuses non-planning scopes
  const verifier = randomBytes(32).toString("base64url");
  const challenge = s256(verifier);
  const authUrl = (scope = "planning") =>
    `${s.origin}/oauth/authorize?${new URLSearchParams({
      response_type: "code",
      client_id: client.client_id,
      redirect_uri: claudeUri,
      code_challenge: challenge,
      code_challenge_method: "S256",
      state: "st-123",
      scope,
      resource: s.origin + "/mcp",
    })}`;

  const anonConsent = await fetch(authUrl(), { redirect: "manual" });
  assert.equal(anonConsent.status, 200);
  const anonHtml = await anonConsent.text();
  assert.ok(anonHtml.includes("Continue"));
  assert.ok(anonHtml.includes("continue=1"));

  const anonLoop = await fetch(authUrl() + "&continue=1", {
    redirect: "manual",
  });
  assert.equal(anonLoop.status, 401);
  assert.ok((await anonLoop.text()).includes("/?return="));

  const getMcp = await fetch(s.origin + "/mcp");
  assert.equal(getMcp.status, 405);
  assert.equal(getMcp.headers.get("allow"), "POST");

  const badScope = await fetch(authUrl("planning logs"), {
    redirect: "manual",
    headers: { cookie: owner },
  });
  assert.equal(badScope.status, 303);
  assert.ok(badScope.headers.get("location")?.includes("error=invalid_scope"));

  const consentRes = await fetch(authUrl("planning offline_access"), {
    headers: { cookie: owner },
  });
  assert.equal(consentRes.status, 200);
  assert.equal(consentRes.headers.get("referrer-policy"), "same-origin");
  const page = await consentRes.text();
  assert.ok(page.includes("planning access only"));
  assert.ok(page.includes("Claude Test"));

  const form = new URLSearchParams({
    client_id: extract(page, "client_id"),
    redirect_uri: extract(page, "redirect_uri"),
    code_challenge: extract(page, "code_challenge"),
    state: extract(page, "state"),
    csrf: extract(page, "csrf"),
    decision: "allow",
  });
  const approveRes = await fetch(s.origin + "/oauth/authorize", {
    method: "POST",
    redirect: "manual",
    headers: {
      origin: s.origin,
      cookie: owner,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: form,
  });
  assert.equal(approveRes.status, 303);
  const callback = new URL(approveRes.headers.get("location")!);
  assert.equal(callback.origin + callback.pathname, claudeUri);
  assert.equal(callback.searchParams.get("state"), "st-123");
  assert.equal(callback.searchParams.get("iss"), s.origin);
  const code = callback.searchParams.get("code")!;
  assert.ok(code);

  // 4. Token exchange checks PKCE S256 and consumes code once
  const badPkce = await fetch(s.origin + "/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: client.client_id,
      redirect_uri: claudeUri,
      code,
      code_verifier: "wrong-" + verifier,
    }),
  });
  assert.equal(badPkce.status, 400);

  // Re-authorize since the failed exchange consumed the code
  const consentRes2 = await fetch(authUrl(), { headers: { cookie: owner } });
  const page2 = await consentRes2.text();
  const approveRes2 = await fetch(s.origin + "/oauth/authorize", {
    method: "POST",
    redirect: "manual",
    headers: {
      origin: s.origin,
      cookie: owner,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: extract(page2, "client_id"),
      redirect_uri: extract(page2, "redirect_uri"),
      code_challenge: extract(page2, "code_challenge"),
      state: extract(page2, "state"),
      csrf: extract(page2, "csrf"),
      decision: "allow",
    }),
  });
  const code2 = new URL(approveRes2.headers.get("location")!).searchParams.get(
    "code",
  )!;

  const tokenRes = await fetch(s.origin + "/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: client.client_id,
      redirect_uri: claudeUri,
      code: code2,
      code_verifier: verifier,
    }),
  });
  assert.equal(tokenRes.status, 200);
  const tokens = await tokenRes.json();
  assert.ok(tokens.access_token.startsWith("dko_at_"));
  assert.ok(tokens.refresh_token.startsWith("dko_rt_"));
  assert.ok(tokens.expires_in > 0 && tokens.expires_in <= 900);
  assert.equal(tokens.scope, "planning");

  // 5. MCP tools work with planning scope only
  const callMcp = (token: string, name: string, args: unknown) =>
    fetch(s.origin + "/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + token,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
      }),
    });

  const weekStart = "2030-01-07"; // Monday
  const oneDay = "2030-01-08"; // Tuesday
  const ctxRes = await callMcp(tokens.access_token, "get_planning_context", {
    start: weekStart,
  });
  assert.equal(ctxRes.status, 200);
  const ctx = JSON.parse((await ctxRes.json()).result.content[0].text);

  // Preview one-day draft, reject it
  const draft1Res = await callMcp(tokens.access_token, "preview_weekly_plan", {
    start: weekStart,
    rev: ctx.rev,
    key: "one-day-v1",
    summary: "Tuesday focus only",
    blocks: [
      {
        day: oneDay,
        area: "Learn",
        title: "Read chapter",
        time: "08:00",
        minutes: 30,
        mode: "Recovery",
      },
    ],
  });
  assert.equal(draft1Res.status, 200);
  const draft1 = JSON.parse((await draft1Res.json()).result.content[0].text);
  assert.equal(draft1.status, "pending");

  const rejectRes = await s.call(
    "access",
    { action: "rejectWeek", id: draft1.id },
    owner,
  );
  assert.equal(rejectRes.status, 200);

  // Preview again, approve it, verify only Tuesday changed
  const draft2Res = await callMcp(tokens.access_token, "preview_weekly_plan", {
    start: weekStart,
    rev: ctx.rev,
    key: "one-day-v2",
    summary: "Tuesday focus only",
    blocks: [
      {
        day: oneDay,
        area: "Learn",
        title: "Read chapter",
        time: "08:00",
        minutes: 30,
        mode: "Recovery",
      },
    ],
  });
  assert.equal(draft2Res.status, 200);
  const draft2 = JSON.parse((await draft2Res.json()).result.content[0].text);

  const approveWeekRes = await s.call(
    "access",
    { action: "approveWeek", id: draft2.id },
    owner,
  );
  assert.equal(approveWeekRes.status, 200);

  const entries = (
    await s.db.query("SELECT day,title FROM entries WHERE removed IS NULL")
  ).rows;
  assert.deepEqual(entries, [{ day: oneDay, title: "Read chapter" }]);
  const modes = (await s.db.query("SELECT day,mode FROM day_modes")).rows;
  assert.deepEqual(modes, [{ day: oneDay, mode: "Recovery" }]);

  // Undo restores empty week
  const undoRes = await s.call(
    "access",
    { action: "undoWeek", id: draft2.id },
    owner,
  );
  assert.equal(undoRes.status, 200);
  assert.equal(
    (await s.db.query("SELECT day FROM entries WHERE removed IS NULL")).rows
      .length,
    0,
  );
  assert.equal((await s.db.query("SELECT day FROM day_modes")).rows.length, 0);

  // 6. Refresh token rotates and reuse revokes family
  const rotRes = await fetch(s.origin + "/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: client.client_id,
      refresh_token: tokens.refresh_token,
    }),
  });
  assert.equal(rotRes.status, 200);
  const rotated = await rotRes.json();
  assert.notEqual(rotated.refresh_token, tokens.refresh_token);

  // Reuse old refresh token -> fails and revokes family
  const reuseRes = await fetch(s.origin + "/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: client.client_id,
      refresh_token: tokens.refresh_token,
    }),
  });
  assert.equal(reuseRes.status, 400);

  const afterReuse = await fetch(s.origin + "/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: client.client_id,
      refresh_token: rotated.refresh_token,
    }),
  });
  assert.equal(afterReuse.status, 400);

  // 7. Revoke endpoint revokes active access token
  const revRes = await fetch(s.origin + "/oauth/revoke", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      token: tokens.access_token,
      client_id: client.client_id,
    }),
  });
  assert.equal(revRes.status, 200);
  assert.equal(
    (
      await callMcp(tokens.access_token, "get_planning_context", {
        start: weekStart,
      })
    ).status,
    401,
  );

  // 8. Connected apps list & Disconnect removes grant immediately
  const consentRes3 = await fetch(authUrl(), { headers: { cookie: owner } });
  const page3 = await consentRes3.text();
  const approveRes3 = await fetch(s.origin + "/oauth/authorize", {
    method: "POST",
    redirect: "manual",
    headers: {
      origin: s.origin,
      cookie: owner,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: extract(page3, "client_id"),
      redirect_uri: extract(page3, "redirect_uri"),
      code_challenge: extract(page3, "code_challenge"),
      state: extract(page3, "state"),
      csrf: extract(page3, "csrf"),
      decision: "allow",
    }),
  });
  const code3 = new URL(approveRes3.headers.get("location")!).searchParams.get(
    "code",
  )!;
  const tok3 = await (
    await fetch(s.origin + "/oauth/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: client.client_id,
        redirect_uri: claudeUri,
        code: code3,
        code_verifier: verifier,
      }),
    })
  ).json();

  const listRes = await (
    await s.call("access", { action: "list" }, owner)
  ).json();
  const app = listRes.apps.find(
    (a: { name: string }) => a.name === "Claude Test",
  );
  assert.ok(app);

  const discRes = await s.call(
    "access",
    { action: "revoke", id: app.id },
    owner,
  );
  assert.equal(discRes.status, 200);
  assert.equal(
    (
      await callMcp(tok3.access_token, "get_planning_context", {
        start: weekStart,
      })
    ).status,
    401,
  );
});

test("OAuth rejects lookalike callbacks, code replay, expiry, CSRF, framing, other users and floods", async (t) => {
  resetOAuthLimits();
  const s = await startServer();
  t.after(s.stop);
  const owner = await s.join("alice");
  const other = await s.join("bob");

  // Lookalike callbacks refused
  for (const uri of [
    "https://claude.ai.evil.com/api/mcp/auth_callback",
    "https://claude.ai/api/mcp/auth_callback?x=1",
    "http://claude.ai/api/mcp/auth_callback",
    "https://chatgpt.com/connector/oauth/short",
    "https://chatgpt.com/connector/oauth/abc12345_test/extra",
    "https://chatgpt.com.evil/connector_platform_oauth_redirect",
  ]) {
    const res = await fetch(s.origin + "/oauth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ client_name: "Lookalike", redirect_uris: [uri] }),
    });
    assert.equal(res.status, 400, `expected 400 for ${uri}`);
  }

  const claudeUri = "https://claude.ai/api/mcp/auth_callback";
  const client = await (
    await fetch(s.origin + "/oauth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        client_name: "Claude Guard",
        redirect_uris: [claudeUri],
      }),
    })
  ).json();

  const verifier = randomBytes(32).toString("base64url");
  const authUrl = `${s.origin}/oauth/authorize?${new URLSearchParams({
    response_type: "code",
    client_id: client.client_id,
    redirect_uri: claudeUri,
    code_challenge: s256(verifier),
    code_challenge_method: "S256",
    state: "st-guard",
    scope: "planning",
  })}`;

  // Consent cannot be framed by another site
  const consentRes = await fetch(authUrl, { headers: { cookie: owner } });
  assert.equal(consentRes.status, 200);
  assert.ok(
    consentRes.headers
      .get("content-security-policy")
      ?.includes("frame-ancestors 'none'"),
  );
  const page = await consentRes.text();
  const baseForm = {
    client_id: extract(page, "client_id"),
    redirect_uri: extract(page, "redirect_uri"),
    code_challenge: extract(page, "code_challenge"),
    state: extract(page, "state"),
    csrf: extract(page, "csrf"),
    decision: "allow",
  };

  // Forged CSRF or wrong Origin refused
  const badCsrf = await fetch(s.origin + "/oauth/authorize", {
    method: "POST",
    redirect: "manual",
    headers: {
      origin: s.origin,
      cookie: owner,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ ...baseForm, csrf: "forged" }),
  });
  assert.equal(badCsrf.status, 403);

  const badOrigin = await fetch(s.origin + "/oauth/authorize", {
    method: "POST",
    redirect: "manual",
    headers: {
      origin: "https://evil.example",
      cookie: owner,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(baseForm),
  });
  assert.equal(badOrigin.status, 403);

  // Legitimate approval -> code works once only
  const approveRes = await fetch(s.origin + "/oauth/authorize", {
    method: "POST",
    redirect: "manual",
    headers: {
      origin: s.origin,
      cookie: owner,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(baseForm),
  });
  const code = new URL(approveRes.headers.get("location")!).searchParams.get(
    "code",
  )!;

  const tokRes = await fetch(s.origin + "/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: client.client_id,
      redirect_uri: claudeUri,
      code,
      code_verifier: verifier,
    }),
  });
  assert.equal(tokRes.status, 200);
  const tokens = await tokRes.json();

  const replayRes = await fetch(s.origin + "/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: client.client_id,
      redirect_uri: claudeUri,
      code,
      code_verifier: verifier,
    }),
  });
  assert.equal(replayRes.status, 400);

  // Second person sees nothing and cannot disconnect owner's app
  const ownerList = await (
    await s.call("access", { action: "list" }, owner)
  ).json();
  assert.equal(ownerList.apps.length, 1);
  const otherList = await (
    await s.call("access", { action: "list" }, other)
  ).json();
  assert.equal(otherList.apps.length, 0);
  const otherRevoke = await s.call(
    "access",
    { action: "revoke", id: ownerList.apps[0].id },
    other,
  );
  assert.equal(otherRevoke.status, 404);

  // Reused refresh token ends the connection (including rotated access token)
  const rot = await (
    await fetch(s.origin + "/oauth/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        client_id: client.client_id,
        refresh_token: tokens.refresh_token,
      }),
    })
  ).json();
  const reuse = await fetch(s.origin + "/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: client.client_id,
      refresh_token: tokens.refresh_token,
    }),
  });
  assert.equal(reuse.status, 400);
  const deadAccess = await fetch(s.origin + "/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + rot.access_token,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  });
  assert.equal(deadAccess.status, 401);

  // Expired access token is refused
  const digest = createHash("sha256").update(tokens.access_token).digest("hex");
  await s.db.query(
    "UPDATE oauth_tokens SET revoked=NULL, expires=now() - interval '1 minute' WHERE digest=$1",
    [digest],
  );
  const expiredAccess = await fetch(s.origin + "/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + tokens.access_token,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  });
  assert.equal(expiredAccess.status, 401);

  // Repeated registration attempts are limited (429), even with spoofed headers
  let saw429 = false;
  for (let i = 0; i < 20; i++) {
    const r = await fetch(s.origin + "/oauth/register", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "cf-connecting-ip": `203.0.113.${i + 1}`,
      },
      body: JSON.stringify({
        client_name: "Flood " + i,
        redirect_uris: [claudeUri],
      }),
    });
    if (r.status === 429) {
      saw429 = true;
      break;
    }
  }
  assert.ok(saw429, "expected 429 after repeated register attempts");
});
