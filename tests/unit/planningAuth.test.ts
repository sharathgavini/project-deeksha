import assert from "node:assert/strict";
import { test } from "node:test";
import { planningAuth } from "../../src/auth/planningAuth.ts";

test("only the configured planning subject, client, issuer and resource can use its grant", async () => {
  const config = {
    issuer: "https://id.invalid",
    endpoint: "https://id.invalid/check",
    client: "resource",
    secret: "synthetic",
    chatClient: "chat",
    subject: "person",
    grant: "12345678-1234-4234-8234-123456789abc",
  };
  const origin = "https://app.invalid";
  const claims = {
    active: true,
    sub: "person",
    client_id: "chat",
    iss: config.issuer,
    aud: origin + "/mcp",
    scope: "planning",
    exp: Date.now() / 1000 + 300,
  };
  for (const change of [
    {},
    { active: false },
    { aud: origin },
    { client_id: "other" },
    { sub: "other" },
    { iss: "other" },
    { scope: "read" },
    { exp: 1 },
    { nbf: claims.exp },
  ]) {
    const verify = planningAuth(config, origin, async () =>
      Response.json({ ...claims, ...change }),
    );
    assert.equal(
      await verify("fixture"),
      Object.keys(change).length ? undefined : config.grant,
    );
  }
});
