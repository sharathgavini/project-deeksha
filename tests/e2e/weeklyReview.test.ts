import { test } from "node:test";
import assert from "node:assert/strict";
import { openApp } from "../helpers/app.ts";
import { day, monday, shift } from "../../web/shared/dates.ts";

test("a planning grant can only propose and the owner reviews the full week once", async (t) => {
  const { server, button, page, navigate, drawer, read, snapshot, itemsOf } =
    await openApp(t, { width: 390 });
  await navigate("Access");
  await button("Assistants").click();
  await page.getByText("Create manual access key").click();
  await page.getByRole("checkbox", { name: "planning", exact: true }).check();
  await button("Create access key").click();
  const secret = await page.getByLabel(/Copy now/).inputValue();
  const start = monday(day(7));
  const { rev } = await read();
  const response = await fetch(server.origin + "/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + secret,
    },
    body: JSON.stringify({
      id: 1,
      jsonrpc: "2.0",
      method: "tools/call",
      params: {
        name: "preview_weekly_plan",
        arguments: {
          rev,
          start,
          key: "weekly-ui-example",
          summary: "An easy start",
          blocks: [
            {
              day: start,
              title: "Check bike",
              area: "Life",
              time: "08:15",
              minutes: 15,
              note: "Tyre pressure",
            },
            {
              day: shift(start, 1),
              title: "Pack bag",
              area: "Life",
              time: "09:00",
              minutes: 10,
            },
          ],
        },
      },
    }),
  });
  assert.equal(response.status, 200);
  await button("Plans").click();
  await button("Refresh").click();
  await drawer.getByText("An easy start", { exact: true }).waitFor();
  await drawer.getByText("Tyre pressure", { exact: true }).waitFor();
  await drawer.getByText("Pack bag", { exact: true }).waitFor();
  await snapshot("Weekly plan preview");
  assert.equal((await itemsOf()).length, 0);
  await button("Approve week").click();
  await button("Undo week").waitFor();
  assert.deepEqual((await itemsOf()).map((i) => i.title).sort(), [
    "Check bike",
    "Pack bag",
  ]);
  await button("Undo week").click();
  await button("Undo week").waitFor({ state: "hidden" });
  assert.equal((await itemsOf()).filter((i) => !i.removed).length, 0);
});

test("an assistant cannot make a conflicting proposal approvable in the drawer", async (t) => {
  const { page, navigate, button, drawer, snapshot } = await openApp(t, {
    width: 390,
  });
  const start = monday(day(7));
  await page.route("**/access", (route) =>
    route.fulfill({
      json: {
        keys: [],
        admin: false,
        requests: [],
        weeks: [
          {
            id: "fixture",
            summary: "Conflicting sessions",
            start,
            status: "pending",
            stale: false,
            blocks: [
              {
                title: "Strength",
                area: "Health",
                day: start,
                gym: [{ name: "Shoulder press", sets: 3, reps: 10 }],
              },
            ],
            conflicts: ["08:00 overlaps a meeting"],
            groceries: ["Oats 50 g"],
          },
        ],
      },
    }),
  );
  await navigate("Access");
  await drawer.getByText("08:00 overlaps a meeting").waitFor();
  await drawer.getByText("Shoulder press · 3 x 10").waitFor();
  await drawer.getByText("Oats 50 g").waitFor();
  assert.ok(await button("Approve plan").isDisabled());
  assert.ok(await button("Reject").isEnabled());
  await snapshot("Weekly plan conflicts");
});
