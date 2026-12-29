import { test } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "../helpers/server.ts";

test("hosted planning discovery, grant scope and revocation over HTTP", async (t) => {
  const provider = {
    issuer: "https://auth.invalid",
    endpoint: "https://auth.invalid/check",
    client: "test-resource",
    secret: "synthetic",
    chatClient: "test-planner",
    subject: "synthetic-owner",
    grant: "00000000-0000-4000-8000-000000000001",
  };
  const http = fetch;
  let audience: string;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (url !== provider.endpoint) return http(url, init);
    return Response.json({
      active: true,
      iss: provider.issuer,
      client_id: provider.chatClient,
      sub: provider.subject,
      scope: "planning",
      aud: audience,
      exp: Date.now() / 1000 + 300,
    });
  });
  const s = await startServer(provider);
  t.after(s.stop);
  audience = s.origin + "/mcp";
  const request = (token?: string) =>
    http(audience, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(token && { authorization: "Bearer " + token }),
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
  const denied = await request();
  assert.equal(denied.status, 401);
  const metadata = s.origin + "/.well-known/oauth-protected-resource/mcp";
  assert.ok(denied.headers.get("www-authenticate")?.includes(metadata));
  assert.equal((await (await http(metadata)).json()).resource, audience);
  const owner = await s.join("hostedowner");
  for (const scopes of [["planning", "logs"], ["planning"]]) {
    const { keys } = await (
      await s.call("access", { action: "grant", scopes }, owner)
    ).json();
    const key = keys.find(
      (k: { scopes: string[] }) => k.scopes.length === scopes.length,
    );
    await s.db.query("UPDATE access_keys SET id=$1 WHERE id=$2", [
      provider.grant,
      key.id,
    ]);
    assert.equal(
      (await request("provider-token")).status,
      scopes.length === 1 ? 200 : 401,
    );
    await s.db.query("DELETE FROM access_keys WHERE id=$1", [provider.grant]);
    assert.equal((await request("provider-token")).status, 401);
  }
});
