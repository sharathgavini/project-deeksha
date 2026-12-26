import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import type { Account } from "../../src/contracts/api.ts";
import { createApp } from "../../src/app.ts";
import { createDatabase, queryOf } from "./database.ts";

export const password = "Test-only-passphrase";

// The app with an empty in-memory database, on any free port. Whoever starts
// it stops it.
export async function startServer() {
  const db = await createDatabase([]);
  const server = createServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address === "object");
  const origin = "http://127.0.0.1:" + address.port;
  const invitation = "demo-test-invitation";
  const settings = { origin, invitation, demo: true, model: null };
  server.on("request", createApp(queryOf(db), settings));

  const call = (path: string, body = {}, cookie = "") =>
    fetch(origin + "/" + path, {
      method: "POST",
      headers: { origin, "Content-Type": "application/json", cookie },
      body: JSON.stringify(body),
    });
  return {
    origin,
    call,
    // Creates an account and returns its session cookie.
    join: async (name: string) => {
      const answer = await call("join", { name, password, invite: invitation });
      assert.equal(answer.status, 200);
      return answer.headers.get("set-cookie")!.split(";")[0];
    },
    read: async (cookie: string): Promise<Account> =>
      (await call("read", {}, cookie)).json(),
    upload: (body: Buffer, cookie = "", name = "drill.gif", headers = {}) =>
      fetch(origin + "/media?name=" + encodeURIComponent(name), {
        method: "POST",
        headers: {
          origin,
          "Content-Type": "application/octet-stream",
          cookie,
          ...headers,
        },
        body: new Uint8Array(body),
      }),
    stop: async () => {
      server.closeAllConnections();
      server.close();
      await db.close();
    },
  };
}
export type Server = Awaited<ReturnType<typeof startServer>>;
