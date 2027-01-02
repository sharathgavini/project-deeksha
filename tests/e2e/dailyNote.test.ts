import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { openApp, today } from "../helpers/app.ts";

test("a note of a connected app is shown in Progress as plain text and can be deleted", async (t) => {
  const { page, server, send, navigate, button, smallTargets, snapshot } =
    await openApp(t, { width: 375, touch: true });
  const { secret, keys } = await send("access", {
    action: "grant",
    scopes: ["planning"],
  });
  const client = randomUUID();
  await server.db.query(
    "INSERT INTO oauth_clients(id,name,redirects) VALUES($1,'ChatGPT','[]')",
    [client],
  );
  await server.db.query(
    "INSERT INTO oauth_tokens(digest,client_id,grant_id,owner,family,kind,expires) SELECT $1,$2,id,owner,$3,'access',now()+'1 hour'::interval FROM access_keys WHERE id=$4",
    [randomUUID(), client, randomUUID(), keys[0].id],
  );

  // Nothing about it while there is none.
  await navigate("Progress");
  await button("Overview").waitFor();
  const card = page.getByRole("region", { name: "Daily note" });
  assert.equal(await card.count(), 0);

  await navigate("Access");
  await button("Assistants").click();
  const allow = page.getByRole("checkbox", { name: /^Daily note/ });
  assert.equal(await allow.isChecked(), false);
  await allow.click();
  await page.waitForFunction(
    () => document.querySelector<HTMLInputElement>(".app input")?.checked,
  );
  await snapshot("access-note-375");
  assert.deepEqual(
    await smallTargets(".access-row.app :is(button, label)"),
    [],
  );
  await page.keyboard.press("Escape");

  const answer = await fetch(server.origin + "/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + secret,
    },
    body: JSON.stringify({
      ...{ jsonrpc: "2.0", id: 1, method: "tools/call" },
      params: {
        name: "save_daily_note",
        arguments: {
          day: today,
          text: "Three rides this week, one more than last week. Sleep was short on two nights, so keep tomorrow easy. <b>Rest</b>",
        },
      },
    }),
  });
  assert.equal(answer.status, 200);

  await navigate("Today");
  await navigate("Progress");
  await card.getByText("<b>Rest</b>").waitFor();
  await card.getByText(/^ChatGPT · /).waitFor();
  await snapshot("daily-note-375");
  assert.deepEqual(await smallTargets(".dailyNote button"), []);
  page.on("dialog", (d) => d.accept());
  await card.getByRole("button", { name: "Delete" }).click();
  await card.waitFor({ state: "detached" });
  await page.reload();
  await navigate("Progress");
  await button("Overview").waitFor();
  await page.waitForLoadState("networkidle");
  assert.equal(await card.count(), 0);
});
