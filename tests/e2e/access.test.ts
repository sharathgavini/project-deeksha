import { test } from "node:test";
import assert from "node:assert/strict";
import { openApp } from "../helpers/app.ts";
for (const width of [390, 1280])
  test("MCP grant and revoke in More at " + width, async (t) => {
    const { button, page, navigate } = await openApp(t, { width });
    await navigate("Access");
    await button("Sync").click();
    await page.getByText(/^Not set up on this server yet/).waitFor();
    await button("Assistants").click();
    await page.getByText("Create manual access key").click();
    const create = button("Create access key");
    assert.ok(await create.isDisabled());
    await page.getByRole("checkbox", { name: "pending" }).check();
    await create.click();
    const code = page.getByLabel(/Copy now/);
    await code.waitFor();
    assert.equal((await code.inputValue()).length, 64);
    await button("Revoke").click();
    await code.waitFor({ state: "hidden" });
    assert.equal(await button("Revoke").count(), 0);
    assert.ok(
      await page
        .locator(".connections")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
  });

test("Access lists current session and supports changing a password", async (t) => {
  const { navigate, page, button } = await openApp(t, { width: 375 });
  await navigate("Access");
  await button("Account").click();
  await page.getByText("This device").waitFor();
  await page.locator("summary").filter({ hasText: "Change password" }).click();
  const form = page.getByRole("form", { name: "Change password" });
  await form.getByLabel("Current password").fill("Test-only-passphrase");
  await form
    .getByLabel("New password", { exact: false })
    .first()
    .fill("replacement-password");
  await form.getByLabel("Repeat new password").fill("replacement-password");
  await form.getByRole("button", { name: "Change password" }).click();
  await page
    .getByText("Password changed. Other browsers signed out.")
    .waitFor();
});

test("other devices of one day are told apart by their time", async (t) => {
  const { navigate, page, button } = await openApp(t, { width: 375 });
  await page.route("**/access", async (route) => {
    const answer = await route.fetch();
    const body = await answer.json();
    const at = (hour: string) => "2035-01-08T" + hour + ":00:00+05:30";
    body.sessions = [
      ...body.sessions,
      { id: "a", current: false, expires: at("09") },
      { id: "b", current: false, expires: at("18") },
    ];
    await route.fulfill({ response: answer, json: body });
  });
  await navigate("Access");
  await button("Account").click();
  await page.getByText("Other devices").click();
  const rows = await page.locator(".others small").allTextContents();
  assert.equal(rows.length, 2);
  assert.notEqual(rows[0], rows[1]);
});
