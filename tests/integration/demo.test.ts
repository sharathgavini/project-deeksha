import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { test } from "node:test";

const port = 3103;
const origin = "http://127.0.0.1:" + port;

// The sample demo fills two accounts through the same requests as the app, so
// it stops working when a request changes and the script does not.
test("the sample demo starts with two accounts in one household", async () => {
  const demo = spawn(process.execPath, ["scripts/demo.ts", "--sample"], {
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  let problems = "";
  demo.stderr.on("data", (text) => (problems += text));
  let expired: NodeJS.Timeout | undefined;
  try {
    const accounts = await new Promise<string[][]>((resolve, reject) => {
      expired = setTimeout(() => reject(Error("Not ready")), 60000);
      demo.on("exit", () => reject(Error("The demo stopped. " + problems)));
      demo.stdout.on("data", (text) => {
        output += text;
        const found = [
          ...output.matchAll(
            /^(?:Sample|Partner) account: (\w+) \/ (\w+)\r?\n/gm,
          ),
        ];
        if (found.length < 2) return;
        resolve(found.map((f) => [f[1], f[2]]));
      });
    });
    const call = (path: string, body: object, cookie = "") =>
      fetch(origin + "/" + path, {
        method: "POST",
        headers: { origin, "Content-Type": "application/json", cookie },
        body: JSON.stringify(body),
      });
    const [sample, partner] = await Promise.all(
      accounts.map(async ([name, password]) => {
        const login = await call("login", { name, password });
        assert.equal(login.status, 200, name);
        const cookie = login.headers.get("set-cookie")!.split(";")[0];
        return (await call("read", { from: "0001-01-01" }, cookie)).json();
      }),
    );
    assert(sample.data.items.length > 100);
    for (const kind of [
      "checkin",
      "milestone",
      "recipe",
      "ride",
      "application",
    ])
      assert(
        sample.records.some((r: any) => r.kind === kind),
        kind,
      );
    assert.equal(sample.home.id, partner.home.id);
    assert.equal(partner.home.members.length, 2);
    assert(partner.home.shared.some((s: any) => s.kind === "tick"));
    assert.equal(problems, "");
  } finally {
    clearTimeout(expired);
    demo.kill();
  }
});
