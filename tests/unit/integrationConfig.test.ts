import assert from "node:assert/strict";
import { test } from "node:test";
import { readConfig } from "../../src/config.ts";

test("Calendar credentials must be configured together", () => {
  const env = {
    DATABASE_URL: "postgres://fixture",
    ORIGIN: "https://fixture.invalid",
    INVITE: "synthetic-invitation",
  };
  assert.equal(readConfig(env).google, undefined);
  for (const key of ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]) {
    assert.throws(() => readConfig({ ...env, [key]: "fixture" }), /together/);
  }
  assert.deepEqual(
    readConfig({
      ...env,
      GOOGLE_CLIENT_ID: "id",
      GOOGLE_CLIENT_SECRET: "secret",
    }).google,
    { id: "id", secret: "secret" },
  );
});
