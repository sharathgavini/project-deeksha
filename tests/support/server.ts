import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";

export const password = "Test-only-passphrase";

// The real server in demo mode, with an empty in-memory database. Test files
// run at the same time, so each one needs a port of its own.
export async function startServer(port: number) {
  const origin = "http://127.0.0.1:" + port;
  const invite = "demo-test-invitation";
  const server = spawn(process.execPath, ["src/server.ts"], {
    env: { ...process.env, ORIGIN: origin, DEMO: "1", INVITE: invite },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("Server stopped");
    }),
  ]);
  const call = (path: string, body = {}, cookie = "") =>
    fetch(origin + "/" + path, {
      method: "POST",
      headers: { origin, "Content-Type": "application/json", cookie },
      body: JSON.stringify(body),
    });
  return {
    origin,
    invite,
    call,
    // Creates an account and returns its session cookie.
    join: async (name: string) => {
      const answer = await call("join", { name, password, invite });
      assert.equal(answer.status, 200);
      return answer.headers.get("set-cookie")!.split(";")[0];
    },
    read: async (cookie: string) => (await call("read", {}, cookie)).json(),
    stop: () => server.kill(),
  };
}
