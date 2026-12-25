import { test } from "node:test";
import assert from "node:assert/strict";
import { routine } from "../web/plan.ts";
import { spawn } from "node:child_process";
import { once } from "node:events";
test("minimum day", () =>
  assert.equal(routine("2026-12-25", "Minimum")[3].title, "Study · 20 min"));
test("accounts, conflict, mobile interaction and persistence within a session", async () => {
  const origin = "http://127.0.0.1:3000",
    invite = "demo-test-invitation",
    password = "Test-only-passphrase";
  const proc = spawn(process.execPath, ["src/server.ts"], {
    env: { ...process.env, ORIGIN: origin, DEMO: "1", INVITE: invite },
    stdio: ["ignore", "pipe", "inherit"],
  });
  try {
    await Promise.race([
      once(proc.stdout, "data"),
      once(proc, "exit").then(() => {
        throw Error("Server stopped");
      }),
    ]);
    const call = (p: string, body = {}, cookie = "") =>
      fetch(origin + "/" + p, {
        method: "POST",
        headers: { origin, "Content-Type": "application/json", cookie },
        body: JSON.stringify(body),
      });
    const join = async (name: string) =>
      (await call("join", { name, password, invite })).headers
        .get("set-cookie")!
        .split(";")[0];
    const a = await join("user1"),
      b = await join("user2");
    const payload = { rev: 0, data: { items: [], modes: {} } };
    assert.equal((await call("save", payload, a)).status, 200);
    assert.equal((await call("save", payload, a)).status, 409);
    assert.equal((await (await call("read", {}, b)).json()).data, null);
    assert.equal((await call("read")).status, 401);
    if (process.env.BROWSER_TEST) {
      const chromium = (await import("@sparticuz/chromium")).default;
      const browser = await (
        await import("@playwright/test")
      ).chromium.launch({
        executablePath: await chromium.executablePath(),
        args: ["--no-sandbox", "--disable-gpu"],
      });
      try {
        const page = await browser.newPage({
          viewport: { width: 375, height: 800 },
        });
        page.setDefaultTimeout(3500);
        page.on("pageerror", console.error);
        page.on("response", (r) => console.log(r.url(), r.status()));
        await page.goto(origin);
        assert.equal(await page.title(), "Deeksha");
        await page.getByLabel("Username").fill("user1");
        await page.getByLabel(/Password/).fill(password);
        await page.getByText("Sign in").click();
        await page.getByText("+ Add workday").click();
        await page.getByText("Study · 90 min", { exact: true }).waitFor();
        await page.getByLabel("Day mode").selectOption("Minimum");
        await page.getByText("Study · 20 min", { exact: true }).waitFor();
        await page.reload();
        await page.getByText("Study · 20 min", { exact: true }).waitFor();
        assert(
          await page.evaluate(() => document.body.scrollWidth <= innerWidth),
        );
        await page.setViewportSize({ width: 1320, height: 900 });
        await page.getByLabel("Quick capture").fill("Film idea");
        await page.getByText("Capture", { exact: true }).click();
        await page.getByText("Inbox 1").click();
        await page.getByText("Film idea").waitFor();
      } finally {
        await browser.close();
      }
    }
  } finally {
    proc.kill();
  }
});
