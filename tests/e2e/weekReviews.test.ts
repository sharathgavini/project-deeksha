import { createHash, randomBytes } from "node:crypto";
import path from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";
import { openApp } from "../helpers/app.ts";
import { password } from "../helpers/server.ts";

const outDir = process.env.SHOT_DIR || "";

test("plan review stacks cleanly at 375 px with plain words and bounded buttons", async (t) => {
  const { page, server, navigate, send } = await openApp(t, { width: 375 });

  // Issue a planning-only grant
  const { secret } = await send("access", {
    action: "grant",
    scopes: ["planning"],
  });
  const callMcp = async (name: string, args: unknown) => {
    const res = await fetch(server.origin + "/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + secret,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
      }),
    });
    assert.equal(res.status, 200);
    return JSON.parse((await res.json()).result.content[0].text);
  };

  // Seed a conflicting block on Monday
  await send("save", {
    rev: 0,
    data: {
      items: [
        {
          id: "busy-1",
          title: "Team standup",
          area: "Career",
          date: "2026-12-28",
          time: "09:00",
          status: "Pending",
          note: "",
          timing: { minutes: 30 },
        },
      ],
      modes: {},
    },
  });

  // One-day plan with gym, meal, and long title
  const ctx = await callMcp("get_planning_context", { start: "2026-12-28" });
  await callMcp("preview_weekly_plan", {
    start: "2026-12-28",
    rev: ctx.rev,
    key: "one-day-ui-1",
    summary: "Wednesday focus with training and lunch",
    blocks: [
      {
        day: "2026-12-30",
        area: "Health",
        title:
          "Upper body strength session with extra focus on controlled tempo",
        time: "09:00",
        minutes: 60,
        gym: [{ name: "Bench press", sets: 3, reps: 10, load: 40, unit: "kg" }],
      },
      {
        day: "2026-12-30",
        area: "Health",
        title: "Chicken fried rice",
        time: "12:30",
        minutes: 30,
        meal: {
          slot: "Lunch",
          portions: 1,
          dish: {
            servings: 1,
            steps: "Stir fry rice and chicken with light soy sauce.",
            items: [
              {
                name: "Chicken fried rice",
                unit: "serving",
                quantity: 1,
                kcal: 540,
                protein: 34,
              },
            ],
          },
        },
      },
    ],
  });

  // Second grant for a conflicting full week proposal
  const { secret: secret2 } = await send("access", {
    action: "grant",
    scopes: ["planning"],
  });
  const callMcp2 = async (name: string, args: unknown) => {
    const res = await fetch(server.origin + "/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + secret2,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
      }),
    });
    assert.equal(res.status, 200);
    return JSON.parse((await res.json()).result.content[0].text);
  };
  await callMcp2("preview_weekly_plan", {
    start: "2026-12-28",
    rev: ctx.rev,
    key: "full-week-conflict-1",
    summary: "Week with one overlap to resolve",
    blocks: [
      {
        day: "2026-12-28",
        area: "Learn",
        title: "Deep study block overlapping morning standup",
        time: "09:00",
        minutes: 45,
      },
      {
        day: "2026-12-29",
        area: "Life",
        title: "Errands",
        time: "18:00",
        minutes: 30,
      },
    ],
  });

  await navigate("Access");
  await page.getByRole("heading", { name: "Wed 30 Dec" }).waitFor();
  await page.getByText("Bench press · 3 x 10 at 40 kg").waitFor();
  await page.getByText("Lunch · 1 portion").waitFor();
  await page
    .getByRole("button", { name: "Approve plan", exact: true })
    .waitFor();
  await page
    .getByRole("button", { name: "Reject", exact: true })
    .first()
    .waitFor();
  await page.getByText("Resolve before approval").waitFor();

  // Check zero horizontal overflow and every proposal button <= 60 px tall
  const checkLayout = async () => {
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth + 1,
    );
    assert.equal(overflow, false, "page scrolls sideways at 375 px");
    const drawerOverflow = await page
      .locator(".connections")
      .evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    assert.equal(
      drawerOverflow,
      false,
      "Access drawer scrolls sideways at 375 px",
    );
    const heights = await page
      .locator(".proposal .actions button")
      .evaluateAll((btns) => btns.map((b) => b.getBoundingClientRect().height));
    for (const h of heights) {
      assert.ok(
        h >= 44 && h <= 60,
        `button height ${h}px out of 44-60px range`,
      );
    }
  };
  await checkLayout();

  if (outDir) {
    await page.locator(".proposal").first().scrollIntoViewIfNeeded();
    await page.screenshot({
      path: path.join(outDir, "review-one-day-375.png"),
    });
    await page.locator(".proposal").nth(1).scrollIntoViewIfNeeded();
    await page.screenshot({
      path: path.join(outDir, "review-week-conflict-375.png"),
    });
  }

  // Approve the one-day plan and verify approved state layout
  await page.getByRole("button", { name: "Approve plan", exact: true }).click();
  await page.getByText("View approved plan").waitFor();
  await checkLayout();
  if (outDir) {
    await page.getByText("View approved plan").scrollIntoViewIfNeeded();
    await page.screenshot({
      path: path.join(outDir, "review-approved-375.png"),
    });
  }
});

test("styled OAuth consent screen fits 375 px without sideways scroll", async (t) => {
  const { page, server, name } = await openApp(t, {
    width: 375,
    signedOut: true,
  });
  await page.getByLabel("Username").fill(name);
  await page.getByLabel(/Password/).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("region", { name: "Agenda" }).waitFor();

  const claudeUri = "https://claude.ai/api/mcp/auth_callback";
  const reg = await (
    await fetch(server.origin + "/oauth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        client_name: "Claude (Example)",
        redirect_uris: [claudeUri],
      }),
    })
  ).json();
  const verifier = randomBytes(32).toString("base64url");
  const authUrl = `${server.origin}/oauth/authorize?${new URLSearchParams({
    response_type: "code",
    client_id: reg.client_id,
    redirect_uri: claudeUri,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    state: "style-test",
    scope: "planning",
  })}`;
  await page.goto(authUrl);
  await page.getByRole("heading", { name: "Allow planning access?" }).waitFor();
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth + 1,
  );
  assert.equal(overflow, false, "consent screen scrolls sideways at 375 px");
  const heights = await page
    .locator("form button")
    .evaluateAll((btns) => btns.map((b) => b.getBoundingClientRect().height));
  for (const h of heights)
    assert.ok(h >= 44 && h <= 60, `consent button height ${h}px out of range`);
  if (outDir)
    await page.screenshot({
      path: path.join(outDir, "oauth-consent-styled-375.png"),
    });
});
