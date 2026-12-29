import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { test } from "node:test";
import assert from "node:assert/strict";
import { openApp } from "../helpers/app.ts";
import { password } from "../helpers/server.ts";

const s256 = (verifier: string) =>
  createHash("sha256").update(verifier).digest("base64url");

async function startCrossSite(
  t: { after: (fn: () => unknown) => void },
  targetUrl: string,
) {
  const srv = createServer((_, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(
      `<!doctype html><html><body><a href="${targetUrl.replaceAll("&", "&amp;")}">Connect Deeksha</a></body></html>`,
    );
  });
  await new Promise<void>((resolve) => srv.listen(0, "localhost", resolve));
  t.after(() => new Promise<void>((resolve) => srv.close(() => resolve())));
  const addr = srv.address();
  if (!addr || typeof addr === "string") throw Error("No cross-site port");
  return `http://localhost:${addr.port}/`;
}

async function registerClient(origin: string) {
  const claudeUri = "https://claude.ai/api/mcp/auth_callback";
  const reg = await (
    await fetch(origin + "/oauth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        client_name: "Claude Browser Test",
        redirect_uris: [claudeUri],
      }),
    })
  ).json();
  const verifier = randomBytes(32).toString("base64url");
  const authUrl = `${origin}/oauth/authorize?${new URLSearchParams({
    response_type: "code",
    client_id: reg.client_id,
    redirect_uri: claudeUri,
    code_challenge: s256(verifier),
    code_challenge_method: "S256",
    state: "e2e-state",
    scope: "planning",
  })}`;
  return { claudeUri, authUrl };
}

test("cross-site OAuth Allow and Cancel work with SameSite=Strict cookie and real Origin", async (t) => {
  const { page, server, name } = await openApp(t, {
    width: 375,
    signedOut: true,
  });
  await page.getByLabel("Username").fill(name);
  await page.getByLabel(/Password/).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("region", { name: "Agenda" }).waitFor();

  const { claudeUri, authUrl } = await registerClient(server.origin);
  const startUrl = await startCrossSite(t, authUrl);

  let callbackUrl = "";
  const seen = (r: { url: () => string }) => {
    if (!callbackUrl && r.url().startsWith(claudeUri)) callbackUrl = r.url();
  };
  page.on("request", seen);
  await page.context().route("https://claude.ai/**", (route) => {
    seen(route.request());
    return route.fulfill({ status: 200, body: "Callback received" });
  });

  // 1. Allow flow from cross-site origin (no manual cookie or Origin header)
  await page.goto(startUrl);
  await page.getByRole("link", { name: "Connect Deeksha" }).click();
  await page.getByRole("link", { name: "Continue" }).click();
  await page.getByRole("heading", { name: "Allow planning access?" }).waitFor();
  await page.getByRole("button", { name: "Allow planning access" }).click();
  await page.getByText("Callback received").waitFor();

  const allowed = new URL(callbackUrl);
  assert.equal(allowed.origin + allowed.pathname, claudeUri);
  assert.ok(allowed.searchParams.get("code"));
  assert.equal(allowed.searchParams.get("state"), "e2e-state");
  assert.equal(allowed.searchParams.get("iss"), server.origin);

  // 2. Cancel flow from cross-site origin
  callbackUrl = "";
  await page.goto(startUrl);
  await page.getByRole("link", { name: "Connect Deeksha" }).click();
  await page.getByRole("link", { name: "Continue" }).click();
  await page.getByRole("heading", { name: "Allow planning access?" }).waitFor();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByText("Callback received").waitFor();

  const denied = new URL(callbackUrl);
  assert.equal(denied.searchParams.get("error"), "access_denied");
  assert.equal(denied.searchParams.get("state"), "e2e-state");
  assert.equal(denied.searchParams.get("iss"), server.origin);
});

test("cross-site OAuth starting signed out signs in and returns to consent without looping", async (t) => {
  const { page, server, name } = await openApp(t, {
    width: 375,
    signedOut: true,
  });
  const { claudeUri, authUrl } = await registerClient(server.origin);
  const startUrl = await startCrossSite(t, authUrl);

  let callbackUrl = "";
  const seen = (r: { url: () => string }) => {
    if (!callbackUrl && r.url().startsWith(claudeUri)) callbackUrl = r.url();
  };
  page.on("request", seen);
  await page.context().route("https://claude.ai/**", (route) => {
    seen(route.request());
    return route.fulfill({ status: 200, body: "Callback received" });
  });

  await page.goto(startUrl);
  await page.getByRole("link", { name: "Connect Deeksha" }).click();
  await page.getByRole("link", { name: "Continue" }).click();
  await page.getByRole("heading", { name: "Sign in first" }).waitFor();
  await page.getByRole("link", { name: "Sign in" }).click();

  await page.getByLabel("Username").fill(name);
  await page.getByLabel(/Password/).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await page.getByRole("heading", { name: "Allow planning access?" }).waitFor();
  await page.getByRole("button", { name: "Allow planning access" }).click();
  await page.getByText("Callback received").waitFor();

  const allowed = new URL(callbackUrl);
  assert.equal(allowed.origin + allowed.pathname, claudeUri);
  assert.ok(allowed.searchParams.get("code"));
  assert.equal(allowed.searchParams.get("state"), "e2e-state");
  assert.equal(allowed.searchParams.get("iss"), server.origin);
});
